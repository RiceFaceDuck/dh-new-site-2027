import { limit, writeBatch, collection, doc, serverTimestamp, getDocs, query, where, documentId } from 'firebase/firestore';
import { get, set } from 'idb-keyval';
import { db, auth } from '../config';
import { getCollectionPath } from 'dh-shared/src/firebase/pathUtils';

export const IDB_INACTIVE_PRODUCTS_KEY = 'dh_inactive_products_cache';

export const inventoryImportService = {
  // Check which SKUs already exist and fetch their data using Local-First 3-Tier Cache
  fetchExistingProducts: async (skus) => {
    try {
      const existingProducts = new Map();
      if (!skus || skus.length === 0) return existingProducts;

      // 🚀 Tier 1 & 2: ตรวจสอบจาก Local Cache (IndexedDB / Session) ก่อนเป็นด่านแรก (0 Reads)
      let cachedCatalog = [];
      try {
        const { catalogHydrationService } = await import('../catalogHydrationService');
        const fastResult = await catalogHydrationService.hydrateCatalog();
        if (Array.isArray(fastResult?.products) && fastResult.products.length > 0) {
          cachedCatalog = fastResult.products;
        } else {
          // หากแคชว่างสนิท ให้ดึง 7 Shards ครั้งเดียว (7 Reads ได้สินค้าทั้งระบบ แทนการยิง query ทีละ 30 SKUs)
          const hydrated = await catalogHydrationService.hydrateCatalog({ forceRefresh: true });
          if (Array.isArray(hydrated?.products)) {
            cachedCatalog = hydrated.products;
          }
        }
      } catch (cacheErr) {
        console.warn('⚠️ [inventoryImportService] Local catalog check fallback:', cacheErr.message);
      }

      const cachedMap = new Map();
      cachedCatalog.forEach(p => {
        if (p.sku) cachedMap.set(String(p.sku).trim().toUpperCase(), p);
      });

      // 🔒 ดึงแคชสินค้าที่ถูกซ่อน/Draft ของหลังบ้านจาก IndexedDB (0 Reads)
      const inactiveMap = new Map();
      try {
        const cachedInactive = await get(IDB_INACTIVE_PRODUCTS_KEY).catch(() => []);
        if (Array.isArray(cachedInactive)) {
          cachedInactive.forEach(p => {
            if (p.sku) inactiveMap.set(String(p.sku).trim().toUpperCase(), p);
          });
        }
      } catch (e) {}

      // ⚡ Zero-Query In-Memory Resolution:
      // เทียบกับทั้งสินค้า Active ใน Shards และสินค้า Inactive ในแคชหลังบ้าน
      const missingSkus = [];
      skus.forEach(sku => {
        const upper = String(sku).trim().toUpperCase();
        if (cachedMap.has(upper)) {
          existingProducts.set(upper, cachedMap.get(upper));
        } else if (inactiveMap.has(upper)) {
          existingProducts.set(upper, inactiveMap.get(upper));
        } else {
          missingSkus.push(upper);
        }
      });

      // หากมี SKU ตัวใดที่ไม่อยู่ในทั้ง 2 แคช ค่อยดึงเฉพาะ Delta จาก Firestore (ประหยัด Reads มหาศาล)
      // 🛡️ Safe Concurrency: ทยอยดึงทีละ 8 ก้อน (ก้อนละ 30 SKUs) ป้องกัน Network Overwhelm เมื่อไฟล์มีหลายพันแถว
      if (missingSkus.length > 0) {
        const chunks = [];
        for (let i = 0; i < missingSkus.length; i += 30) {
          chunks.push(missingSkus.slice(i, i + 30));
        }
        
        let newInactiveFound = false;
        const CONCURRENT_BATCH = 8;
        for (let i = 0; i < chunks.length; i += CONCURRENT_BATCH) {
          const batchChunks = chunks.slice(i, i + CONCURRENT_BATCH);
          const chunkPromises = batchChunks.map(chunk => {
            const q = query(collection(db, getCollectionPath('products')), where(documentId(), 'in', chunk), limit(300));
            return getDocs(q);
          });
          
          const snapshots = await Promise.all(chunkPromises);
          snapshots.forEach(snap => {
            snap.forEach(docSnap => {
              const data = docSnap.data();
              existingProducts.set(docSnap.id, data);
              if (data && data.isActive === false) {
                inactiveMap.set(String(docSnap.id).trim().toUpperCase(), { id: docSnap.id, ...data });
                newInactiveFound = true;
              }
            });
          });
        }

        // เซฟสินค้า Inactive ที่ค้นพบลง IndexedDB เพื่อให้รอบต่อไปเป็น 0 Reads ทันที
        if (newInactiveFound) {
          try {
            await set(IDB_INACTIVE_PRODUCTS_KEY, Array.from(inactiveMap.values()));
          } catch (e) {}
        }
      }
      
      return existingProducts;
    } catch (error) {
      console.error("🔥 Error in fetchExistingProducts:", error);
      throw error;
    }
  },

  processBulkImport: async (products, conflictStrategy, existingMapProvided = null, onProgress = null) => {
    try {
      // 🚀 ประหยัด Reads: หากส่ง existingMap ที่เช็คไว้ตั้งแต่ตอนพรีวิวมา ให้ใช้ทันที ไม่ต้อง query ซ้ำซ้อน
      let existingProductsMap = existingMapProvided;
      if (!existingProductsMap) {
        const skus = products.map(p => p.sku);
        existingProductsMap = await inventoryImportService.fetchExistingProducts(skus);
      }
      
      const toWrite = [];
      const toSkip = [];
      
      products.forEach(p => {
        if (existingProductsMap.has(p.sku)) {
          if (conflictStrategy === 'overwrite') {
            // 🛡️ Smart Write Guard:
            // หากแถวนี้ไม่มีการเปลี่ยนแปลงข้อมูลใดๆ เลย (UNCHANGED) ให้ข้าม ไม่ต้องส่งไปเขียน Firestore ให้เปลืองโควต้า
            if (p._status === 'UNCHANGED') {
              toSkip.push(p);
            } else {
              toWrite.push(p);
            }
          } else {
            toSkip.push(p); // skip is default for existing if not overwrite
          }
        } else {
          toWrite.push(p); // New items always written
        }
      });
      
      // 🛡️ Batch Write Guard: คุมจำนวน Operations รวมต่อ Batch ไม่ให้เกิน 400 ops (Firestore Max = 500)
      if (toWrite.length > 0) {
        const batches = [];
        let currentBatch = writeBatch(db);
        let currentOps = 0;

        // 📦 รวบ Stock Receipts เป็นก้อน Batch เอกสารเดียว (Batch Receipt Chunking)
        // แทนที่จะสร้าง N docs ย่อย ช่วยลด Writes มหาศาล
        const batchReceiptItems = [];

        for (const p of toWrite) {
          const isNew = !existingProductsMap.has(p.sku);
          const existingProduct = existingProductsMap.get(p.sku);

          // 🛡️ Preserve existing media so cache updates retain authentic images
          if (!isNew && existingProduct) {
            if ((!p.images || p.images.length === 0) && existingProduct.images?.length > 0) {
              p.images = existingProduct.images;
            }
            if (!p.image && (existingProduct.image || existingProduct.imageUrl)) {
              p.image = existingProduct.image || existingProduct.imageUrl;
              p.imageUrl = p.image;
            }
          }

          const isAddStockExplicit = p._addStockAmount !== undefined;
          const addedStock = Number(p._addStockAmount || 0);
          const newStockQty = Number(p.stockQuantity || 0);
          
          const willCreateReceipt = (isNew && newStockQty > 0) || (!isNew && isAddStockExplicit && addedStock > 0);

          if (willCreateReceipt) {
            batchReceiptItems.push({
              sku: p.sku,
              quantity: isNew ? newStockQty : addedStock,
              type: isNew ? 'NEW_STOCK' : 'ADD_STOCK'
            });
          }

          // 1 op ต่อ product
          if (currentOps + 1 > 400) {
            batches.push(currentBatch);
            currentBatch = writeBatch(db);
            currentOps = 0;
          }

          const docRef = doc(db, getCollectionPath('products'), p.sku);
          
          if (p.category) {
            p.category_lower = p.category.trim().toLowerCase();
          }

          const productDataToSave = { ...p };
          delete productDataToSave._addStockAmount;
          delete productDataToSave._hasStockConflict;
          delete productDataToSave._status;
          delete productDataToSave._retailMode;
          const adjustmentDiff = productDataToSave._adjustmentDiff;
          delete productDataToSave._adjustmentDiff;

          // 🎯 ถ้าเป็นการนับสต๊อกสินค้าเดิมที่มีผลต่าง ให้สะสมเข้า adjustmentHistory
          if (!isNew && adjustmentDiff !== undefined && adjustmentDiff !== 0) {
            const existingProduct = existingProductsMap.get(p.sku);
            const currentAdjHistory = existingProduct?.adjustmentHistory || {};
            const standardPeriods = ['7', '30', '60', '90', '180', '365'];
            const updatedAdjHistory = { ...currentAdjHistory };
            
            standardPeriods.forEach(period => {
              const currentVal = Number(currentAdjHistory[period] ?? existingProduct?.[`adjustment${period}D`] ?? 0);
              updatedAdjHistory[period] = currentVal + adjustmentDiff;
              productDataToSave[`adjustment${period}D`] = updatedAdjHistory[period];
              p[`adjustment${period}D`] = updatedAdjHistory[period];
            });

            productDataToSave.adjustmentHistory = updatedAdjHistory;
            p.adjustmentHistory = updatedAdjHistory;
          }

          // 🛡️ Undefined Sanitizer Guard: Remove all undefined keys to prevent Firestore SDK rejection
          Object.keys(productDataToSave).forEach(key => {
            if (productDataToSave[key] === undefined) {
              delete productDataToSave[key];
            }
          });

          currentBatch.set(docRef, {
            ...productDataToSave,
            updatedAt: serverTimestamp(),
            ...(isNew ? { createdAt: serverTimestamp() } : {})
          }, { merge: true });
          currentOps += 1;
        }

        // 📦 รวบก้อน Batch Stock Receipt เข้าเป็น Document แม่ชุดเดียว (1 Write ต่อล็อต)
        if (batchReceiptItems.length > 0) {
          if (currentOps + 1 > 400) {
            batches.push(currentBatch);
            currentBatch = writeBatch(db);
            currentOps = 0;
          }
          const batchReceiptRef = doc(collection(db, getCollectionPath('inventory_import_batches')));
          currentBatch.set(batchReceiptRef, {
            batchId: batchReceiptRef.id,
            source: 'excel_bulk_import',
            totalItems: batchReceiptItems.length,
            items: batchReceiptItems,
            createdBy: auth.currentUser?.uid || 'System',
            createdAt: serverTimestamp()
          });
          currentOps += 1;
        }

        if (currentOps > 0) {
          batches.push(currentBatch);
        }

        // Commit ทุก Batch ตามลำดับ พร้อมแจ้ง Progress
        const totalBatches = batches.length;
        for (let bIdx = 0; bIdx < totalBatches; bIdx++) {
          if (onProgress) {
            onProgress({ current: bIdx + 1, total: totalBatches, percent: Math.round(((bIdx) / totalBatches) * 100) });
          }
          await batches[bIdx].commit();
          if (onProgress) {
            onProgress({ current: bIdx + 1, total: totalBatches, percent: Math.round(((bIdx + 1) / totalBatches) * 100) });
          }
        }

        // 🚀 Instant Local-First Cache Hydration & Cross-Device Shard Auto-Sync
        try {
          const { catalogHydrationService } = await import('../catalogHydrationService');
          await catalogHydrationService.syncCatalogShardsWithProducts(toWrite, { action: 'import' });
        } catch (cacheErr) {
          console.warn('⚠️ [inventoryImportService] Shard sync warning, falling back to local cache update:', cacheErr.message);
          try {
            const { catalogHydrationService } = await import('../catalogHydrationService');
            await catalogHydrationService.updateCatalogCacheWithProducts(toWrite);
          } catch {}
        }

        // 🔒 Backoffice Inactive Products Cache Update (ช่วยให้รอบถัดไปเป็น 0 Reads ทันที)
        try {
          const inactiveWritten = toWrite.filter(p => p.isActive === false);
          if (inactiveWritten.length > 0) {
            const currentInactive = (await get(IDB_INACTIVE_PRODUCTS_KEY).catch(() => [])) || [];
            const inactiveMap = new Map();
            currentInactive.forEach(p => { if (p && p.sku) inactiveMap.set(String(p.sku).trim().toUpperCase(), p); });
            inactiveWritten.forEach(p => { if (p && p.sku) inactiveMap.set(String(p.sku).trim().toUpperCase(), p); });
            await set(IDB_INACTIVE_PRODUCTS_KEY, Array.from(inactiveMap.values()));
          }
        } catch (idbErr) {
          console.warn('⚠️ [inventoryImportService] Inactive cache update warning:', idbErr);
        }
      }
      
      return {
        successCount: toWrite.length,
        skippedCount: toSkip.length,
        todoCount: 0
      };
    } catch (error) {
      console.error("🔥 Error in processBulkImport:", error);
      throw error;
    }
  }
};
