/**
 * 🌙 Nightly Chunk Guard & Auto-Rebuilder (Cloud Functions Scheduler)
 * ทำงานอัตโนมัติทุกคืน เวลา 03:00 น. (เวลาไทย) เพื่อตรวจสอบความสมบูรณ์และจัดเรียงก้อนแคตตาล็อก
 */

const { onSchedule } = require("firebase-functions/v2/scheduler");
const { onRequest } = require("firebase-functions/v2/https");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");

/**
 * ฟังก์ชันหลักในการจัดระเบียบและสร้างก้อนแคตตาล็อกทั้งหมด (Self-Healing Chunk Rebuilder)
 * @param {object} db - Firestore Admin Instance
 * @returns {object} สรุปผลการทำงาน
 */
const rebuildAllChunksLogic = async (db) => {
  const startTime = Date.now();
  console.log("🌙 [NightlyChunkGuard] Starting Nightly Catalog Chunks Integrity Check & Rebuild...");

  const results = {
    homeShowcaseItems: 0,
    inventorySummaryItems: 0,
    categoriesRebuilt: 0,
    customersIndexed: 0,
    storefrontSearchItems: 0,
    activePartnersBundled: 0,
    durationMs: 0
  };

  try {
    // -------------------------------------------------------------
    // 1. ดึงข้อมูลสินค้าทั้งหมดที่เปิดขาย (Active Products)
    // -------------------------------------------------------------
    const productsSnap = await db.collection("products").where("isActive", "!=", false).get();
    const allProducts = [];
    
    productsSnap.forEach(docSnap => {
      const data = docSnap.data();
      const sku = String(docSnap.id || data.sku || '').trim().toUpperCase();
      if (sku) {
        allProducts.push({
          sku,
          name: String(data.name || data.productName || '').trim(),
          price: Number(data.Price ?? data.price ?? data.wholesalePrice ?? 0),
          retailPrice: Number(data.retailPrice ?? data.RetailPrice ?? 0) || 0,
          stockQuantity: Number(data.stockQuantity ?? data.qty ?? 0),
          category: String(data.category || 'General').trim(),
          brand: String(data.brand || 'OEM').trim(),
          unit: String(data.unit || 'ชิ้น').trim(),
          images: Array.isArray(data.images) ? data.images.filter(Boolean) : (data.imageUrl ? [data.imageUrl] : []),
          sales30D: Number(data.salesHistory?.['30'] || 0),
          inStock: Number(data.stockQuantity ?? 0) > 0,
          updatedAt: data.updatedAt || null
        });
      }
    });

    console.log(`📦 [NightlyChunkGuard] Scanned ${allProducts.length} active products from database.`);

    // -------------------------------------------------------------
    // 2. สร้างก้อน `catalogs/home_showcase` (สินค้าเด่น/พร้อมขาย 60 รายการแรก)
    // -------------------------------------------------------------
    const inStockItems = allProducts.filter(p => p.inStock);
    const sortedHomeItems = (inStockItems.length >= 20 ? inStockItems : allProducts)
      .sort((a, b) => (b.sales30D || 0) - (a.sales30D || 0))
      .slice(0, 60);

    const homeChunkPayload = {
      chunkId: 'home_showcase',
      type: 'HOME_SHOWCASE',
      totalItems: sortedHomeItems.length,
      generatedAt: FieldValue.serverTimestamp(),
      items: sortedHomeItems.map(p => ({
        sku: p.sku,
        name: p.name,
        price: p.retailPrice,
        retailPrice: p.retailPrice,
        stockQuantity: p.stockQuantity,
        category: p.category,
        brand: p.brand,
        imageUrl: p.images[0] || null,
        inStock: p.retailPrice > 0 && p.inStock
      }))
    };

    await db.collection("catalogs").doc("home_showcase").set(homeChunkPayload, { merge: true });
    results.homeShowcaseItems = sortedHomeItems.length;

    // -------------------------------------------------------------
    // 3. สร้างก้อน `catalogs/inventory_summary_p1` (50 สินค้าแรกของคลังหลังบ้าน)
    // -------------------------------------------------------------
    const sortedInventory = [...allProducts]
      .sort((a, b) => a.sku.localeCompare(b.sku))
      .slice(0, 50);

    const inventoryChunkPayload = {
      chunkId: 'inventory_summary_p1',
      type: 'INVENTORY_SUMMARY',
      totalItems: sortedInventory.length,
      generatedAt: FieldValue.serverTimestamp(),
      items: sortedInventory
    };

    await db.collection("catalogs").doc("inventory_summary_p1").set(inventoryChunkPayload, { merge: true });
    results.inventorySummaryItems = sortedInventory.length;

    // -------------------------------------------------------------
    // 4. จัดกลุ่มหมวดหมู่สินค้าและสร้าง Category Chunks `catalogs/cat_*`
    // -------------------------------------------------------------
    const categoryMap = new Map();
    allProducts.forEach(p => {
      const catKey = (p.category || 'General').toLowerCase().trim();
      if (!categoryMap.has(catKey)) categoryMap.set(catKey, []);
      categoryMap.get(catKey).push(p);
    });

    let catCount = 0;
    for (const [catName, items] of categoryMap.entries()) {
      if (items.length >= 3) {
        // 🛡️ Deterministic Sorting: จัดเรียงตาม SKU เพื่อให้ตรงกับ Pagination Cursor ใน Firestore Query
        const sortedItems = [...items].sort((a, b) => a.sku.localeCompare(b.sku));
        const catChunk = {
          chunkId: `cat_${catName}`,
          category: catName,
          type: 'CATEGORY',
          totalItems: items.length,
          generatedAt: FieldValue.serverTimestamp(),
          items: sortedItems.slice(0, 50).map(p => ({
            sku: p.sku,
            name: p.name,
            price: p.retailPrice,
            retailPrice: p.retailPrice,
            stockQuantity: p.stockQuantity,
            brand: p.brand,
            imageUrl: p.images[0] || null,
            inStock: p.retailPrice > 0 && p.inStock
          }))
        };
        await db.collection("catalogs").doc(`cat_${catName}`).set(catChunk, { merge: true });
        catCount++;
      }
    }
    results.categoriesRebuilt = catCount;

    // -------------------------------------------------------------
    // 4.1. สร้างก้อน `catalogs/categories_index` สำหรับสารบัญหมวดหมู่หน้าร้าน (Zero-Leak Category Index)
    // -------------------------------------------------------------
    try {
      const homeCatSnap = await db.collection("homepage_categories").get();
      const categoriesList = [];
      homeCatSnap.forEach(docSnap => {
        const data = docSnap.data();
        if (data && data.isActive !== false && (data.status === 'active' || data.isActive === true)) {
          let name = String(data.name || '').trim();
          let type = String(data.type || data.name || '').trim();

          // Normalization
          if (name === 'ลำโพง' && (!type || type === 'undefined')) {
            type = 'built in audio';
          }
          if (name.toLowerCase() === 'fan' || type.toLowerCase() === 'fan') {
            type = 'cooling';
          }

          categoriesList.push({
            id: docSnap.id,
            name: name || type || 'General',
            type: type || name,
            imageUrl: data.imageUrl || null,
            buttonShape: data.buttonShape || 'circle',
            order: typeof data.order === 'number' ? data.order : 99
          });
        }
      });

      // Deduplicate by name
      const uniqueCats = Array.from(new Map(categoriesList.map(item => [item.name.toLowerCase().trim(), item])).values());
      uniqueCats.sort((a, b) => a.order - b.order);

      const catIndexPayload = {
        chunkId: 'categories_index',
        type: 'CATEGORIES_INDEX',
        totalItems: uniqueCats.length,
        generatedAt: FieldValue.serverTimestamp(),
        items: uniqueCats
      };

      await db.collection("catalogs").doc("categories_index").set(catIndexPayload, { merge: true });
      results.categoriesIndexed = uniqueCats.length;
    } catch (catIndexErr) {
      console.warn("⚠️ [NightlyChunkGuard] Failed to rebuild categories_index:", catIndexErr);
    }

    // -------------------------------------------------------------
    // 4.5. สร้างก้อน `catalogs/storefront_search_catalog` สำหรับค้นหาหน้าร้าน (Zero-Leak Search Index)
    // -------------------------------------------------------------
    const searchItems = allProducts.map(p => ({
      id: p.sku,
      sku: p.sku,
      name: p.name,
      price: p.retailPrice,
      retailPrice: p.retailPrice,
      stockQuantity: p.stockQuantity,
      brand: p.brand,
      category: p.category,
      imageUrl: p.images[0] || null,
      inStock: p.retailPrice > 0 && p.inStock,
      isActive: true
    }));

    const searchChunkPayload = {
      chunkId: 'storefront_search_catalog',
      type: 'STOREFRONT_SEARCH_CATALOG',
      totalItems: searchItems.length,
      generatedAt: FieldValue.serverTimestamp(),
      items: searchItems
    };

    await db.collection("catalogs").doc("storefront_search_catalog").set(searchChunkPayload, { merge: true });
    results.storefrontSearchItems = searchItems.length;

    // -------------------------------------------------------------
    // 5. สรุปสารบัญลูกค้า `catalogs/customers_directory`
    // -------------------------------------------------------------
    const [usersSnap, ordersSnap] = await Promise.all([
      db.collection("users").get(),
      db.collection("orders").get()
    ]);

    // Build latest order date map + rolling 30D paid-out stats by customer UID, Account ID, and Phone (0 extra reads)
    const customerLastOrderMap = new Map();
    const active30dCutoffMs = Date.now() - (30 * 24 * 60 * 60 * 1000);
    const active30dCustomers = {};
    const active30dPhoneMap = {};
    const active30dAccountMap = {};

    const excludedStatuses = ['cancelled', 'void', 'deleted', 'draft', 'rejected', 'superseded', 'ยกเลิก', 'pending', 'on_account', 'waiting_payment', 'waiting_verification', 'รอชำระ', 'รอตรวจสอบ'];
    const excludedPayStatuses = ['unpaid', 'failed', 'pending', 'draft', 'on_account', 'waiting_payment', 'waiting_verification', 'รอชำระ', 'รอตรวจสอบ', 'ยกเลิก', 'cancelled'];
    const paidStatuses = ['paid', 'completed', 'success', 'approved', 'delivered', 'shipped', 'ปกติ', 'อนุมัติแล้ว'];
    const paidPayStatuses = ['paid', 'completed', 'verified', 'success', 'ชำระแล้ว'];

    ordersSnap.forEach(oDoc => {
      const oData = oDoc.data() || {};
      const statusLower = String(oData.status || '').toLowerCase().trim();
      const orderStatusLower = String(oData.orderStatus || '').toLowerCase().trim();
      const effectiveStatus = orderStatusLower || statusLower;
      const oPaymentStatus = String(oData.paymentStatus || '').toLowerCase().trim();
      if (['cancelled', 'void', 'deleted', 'superseded', 'ยกเลิก'].includes(effectiveStatus) || ['cancelled', 'ยกเลิก'].includes(oPaymentStatus)) return;

      const orderTime = oData.createdAt?.toMillis ? oData.createdAt.toMillis() : (oData.createdAt?.seconds ? oData.createdAt.seconds * 1000 : (typeof oData.createdAt === 'number' ? oData.createdAt : 0));
      if (!orderTime) return;

      const rawUid = oData.customer?.uid || oData.customerInfo?.uid || oData.customerUid || oData.customerId || oData.userId || null;
      const uid = rawUid && rawUid !== 'WALK-IN' ? String(rawUid).trim() : null;
      const rawAccountId = oData.customer?.accountId || oData.customerInfo?.accountId || oData.customer?.customerCode || null;
      const accountId = rawAccountId ? String(rawAccountId).trim().toUpperCase() : null;
      const phone = String(oData.customer?.phone || oData.customerInfo?.phone || oData.customerPhone || oData.phone || oData.walkInPhone || '').replace(/\D/g, '');
      const normPhone = phone.startsWith('66') && phone.length === 11 ? ('0' + phone.substring(2)) : phone;

      if (uid) {
        const prev = customerLastOrderMap.get(uid) || 0;
        if (orderTime > prev) customerLastOrderMap.set(uid, orderTime);
      }
      if (normPhone && normPhone.length >= 9) {
        const prev = customerLastOrderMap.get(normPhone) || 0;
        if (orderTime > prev) customerLastOrderMap.set(normPhone, orderTime);
      }

      // Rolling 30D Paid Out aggregation
      const isPaid =
        !excludedStatuses.includes(statusLower) &&
        !excludedStatuses.includes(orderStatusLower) &&
        !excludedPayStatuses.includes(oPaymentStatus) &&
        (oData.isPaid === true || paidPayStatuses.includes(oPaymentStatus) || paidStatuses.includes(effectiveStatus));

      if (isPaid && orderTime >= active30dCutoffMs) {
        const rawAmt = oData.netTotal ?? oData.totals?.netTotal ?? oData.summary?.finalTotal ?? oData.finalTotal ?? oData.grandTotal ?? oData.total ?? oData.totalAmount ?? 0;
        const orderAmount = Number.isFinite(Number(rawAmt)) && Number(rawAmt) > 0 ? Math.round(Number(rawAmt) * 100) / 100 : 0;
        const primaryKey = uid || accountId || (normPhone && normPhone.length >= 9 ? normPhone : null);
        if (primaryKey) {
          if (!active30dCustomers[primaryKey]) {
            active30dCustomers[primaryKey] = {
              uid: uid || null,
              accountId: accountId || null,
              phone: normPhone && normPhone.length >= 9 ? normPhone : null,
              sales30Days: 0,
              orderCount30Days: 0,
              lastOrderDate: 0
            };
          }
          const entry = active30dCustomers[primaryKey];
          entry.sales30Days = Math.round((entry.sales30Days + orderAmount) * 100) / 100;
          entry.orderCount30Days += 1;
          if (orderTime > entry.lastOrderDate) entry.lastOrderDate = orderTime;
          if (accountId && !active30dAccountMap[accountId]) active30dAccountMap[accountId] = primaryKey;
          if (normPhone && normPhone.length >= 9 && !active30dPhoneMap[normPhone]) active30dPhoneMap[normPhone] = primaryKey;
        }
      }
    });

    const customerList = [];

    usersSnap.forEach(docSnap => {
      const data = docSnap.data() || {};
      const roleLower = String(data.role || 'Customer').toLowerCase();
      const staffRoles = ['admin', 'manager', 'owner', 'staff', 'packer', 'ผู้จัดการ', 'เจ้าของ', 'แอดมิน', 'พนักงานทั่วไป', 'พนักงานแพ็ค', 'บัญชี'];
      const isStaffUser = staffRoles.includes(roleLower) || staffRoles.includes(data.role);

      if (!isStaffUser && data.status !== 'deleted' && data.status !== 'merged' && data.isActive !== false) {
        const resolvedName = data.displayName || data.storeName || data.name || data.accountName || 'ลูกค้าทั่วไป';
        const resolvedPhone = data.phone || data.phoneNumber || '-';
        const resolvedAccountId = data.accountId || data.customerCode || docSnap.id.substring(0, 8).toUpperCase();
        const resolvedRole = data.role || data.rank || 'Customer';

        const cleanP = String(resolvedPhone).replace(/\D/g, '');
        const normP = cleanP.startsWith('66') && cleanP.length === 11 ? ('0' + cleanP.substring(2)) : cleanP;
        const aggregatedLastOrder = customerLastOrderMap.get(docSnap.id) || (normP.length >= 9 ? customerLastOrderMap.get(normP) : 0) || 0;
        const resolvedLastOrderDate = Math.max(
          aggregatedLastOrder,
          data.lastOrderDate?.toMillis ? data.lastOrderDate.toMillis() : (typeof data.lastOrderDate === 'number' ? data.lastOrderDate : 0)
        );
        const active30Key = active30dCustomers[docSnap.id]
          ? docSnap.id
          : (active30dAccountMap[resolvedAccountId] || (normP.length >= 9 ? active30dPhoneMap[normP] : null));
        const active30Stats = active30Key ? active30dCustomers[active30Key] : null;

        const entry = {
          uid: docSnap.id,
          id: docSnap.id,
          storeName: data.storeName || resolvedName,
          phone: resolvedPhone,
          role: resolvedRole,
          accountId: resolvedAccountId,
          walletBalance: Number(data.walletBalance || data.creditBalance || 0),
          creditPoints: Number(data.creditPoints || 0),
          totalAccumulatedPoints: Number(data.totalAccumulatedPoints || data.points || data.creditPoints || 0),
          isActive: data.isActive !== false,
          status: data.status || 'active',
          isManualCustomer: Boolean(data.isManualCustomer)
        };

        if (data.accountName && data.accountName !== entry.storeName) entry.accountName = data.accountName;
        if (data.displayName && data.displayName !== entry.storeName) entry.displayName = data.displayName;
        if (data.name && data.name !== entry.storeName) entry.name = data.name;
        const contact = data.contactName || data.firstName || '';
        if (contact && contact !== entry.storeName) entry.contactName = contact;
        if (data.customerCode && data.customerCode !== resolvedAccountId) entry.customerCode = data.customerCode;
        if (data.rank && data.rank !== resolvedRole) entry.rank = data.rank;
        const courier = data.logisticProvider || data.preferredCourier || '';
        if (courier) entry.logisticProvider = courier;
        const logNote = data.logisticNote || data.shippingNotes || '';
        if (logNote) entry.logisticNote = logNote;
        if (data.taxId) {
          entry.taxId = data.taxId;
          entry.hasTaxInfo = true;
        }
        if (data.email) entry.email = data.email;
        if (data.lineId) entry.lineId = data.lineId;
        if (data.facebook) entry.facebook = data.facebook;
        if (data.source) entry.source = data.source;
        if (resolvedLastOrderDate > 0) entry.lastOrderDate = resolvedLastOrderDate;
        const sales30 = Number(active30Stats?.sales30Days || 0);
        if (sales30 > 0) entry.sales30Days = sales30;
        const count30 = Number(active30Stats?.orderCount30Days || 0);
        if (count30 > 0) entry.orderCount30Days = count30;

        if (data.address && typeof data.address === 'object') {
          const addrLine = String(data.address.addressLine || data.address.fullAddress || '').trim();
          const subDistrict = String(data.address.subDistrict || '').trim();
          const district = String(data.address.district || '').trim();
          const province = String(data.address.province || '').trim();
          const zipCode = String(data.address.zipCode || data.address.postalCode || '').trim();
          const compactAddr = {};
          if (addrLine) compactAddr.addressLine = addrLine;
          if (subDistrict) compactAddr.subDistrict = subDistrict;
          if (district) compactAddr.district = district;
          if (province) compactAddr.province = province;
          if (zipCode) compactAddr.zipCode = zipCode;
          if (Object.keys(compactAddr).length > 0) entry.address = compactAddr;
        } else if (typeof data.address === 'string' && data.address.trim()) {
          entry.address = data.address.trim();
        }

        customerList.push(entry);
      }
    });

    const customersDirectoryPayload = {
      chunkId: 'customers_directory',
      totalCustomers: customerList.length,
      generatedAt: FieldValue.serverTimestamp(),
      customers: customerList
    };

    await db.collection("catalogs").doc("customers_directory").set(customersDirectoryPayload, { merge: true });
    results.customersIndexed = customerList.length;

    // 5.1 เขียนก้อนสรุปยอด 30D PAID OUT `catalogs/customers_active_30d` (1 Write, ล้างบิลเก่าเกิน 30 วันอัตโนมัติ)
    await db.collection("catalogs").doc("customers_active_30d").set({
      version: Date.now(),
      updatedAt: FieldValue.serverTimestamp(),
      windowDays: 30,
      activeCount: Object.keys(active30dCustomers).length,
      customers: active30dCustomers,
      phoneMap: active30dPhoneMap,
      accountMap: active30dAccountMap
    });
    results.customersActive30d = Object.keys(active30dCustomers).length;

    // -------------------------------------------------------------
    // 5.5. รวบก้อนพาร์ทเนอร์ร้านช่าง `catalogs/active_partners_bundle` (Smart Starter Bundle)
    // -------------------------------------------------------------
    const partnersSnap = await db.collection("ActivePartners").get();
    const allActivePartners = [];

    partnersSnap.forEach(pDoc => {
      const p = pDoc.data() || {};
      // 🛡️ Hybrid SEO-Safe Visibility: รวมร้านที่เปิดใช้งาน (isActive !== false) และมีชื่อร้านจริง
      // ร้านที่แต้มหมด (points <= 0) ยังอยู่ใน Bundle/Sitemap (hasCredit: false) เพื่อไม่ให้หลุด Index แต่จัดอันดับไว้ท้ายสุด
      const hasRealStoreName = Boolean(p.storeName || p.partnerName);
      const pts = Number(p.points || 0);
      if (p.isActive !== false && hasRealStoreName) {
        allActivePartners.push({
          id: pDoc.id,
          partnerId: p.partnerId || pDoc.id,
          storeName: p.storeName || p.partnerName || 'ร้านช่างพาร์ทเนอร์',
          partnerName: p.partnerName || p.storeName || 'ร้านช่างพาร์ทเนอร์',
          services: p.services || '',
          phone: p.phone || '',
          messengerUrl: p.messengerUrl || '',
          lineUrl: p.lineUrl || '',
          googleMapLink: p.googleMapLink || p.googleMapsUrl || '',
          latitude: Number(p.latitude || 0),
          longitude: Number(p.longitude || 0),
          storeImage: p.storeImage || p.imageUrl || p.photoURL || '',
          imageUrl: p.imageUrl || p.storeImage || p.photoURL || '',
          address: p.address || '',
          landmarks: p.landmarks || '',
          openHours: p.openHours || '',
          points: pts,
          hasCredit: pts > 0,
          viewsCount: Number(p.viewCount || p.viewsCount || p.visitCount || 0),
          isVerified: p.isVerified === true,
          isActive: true
        });
      }
    });

    // จัดเรียงให้ร้านที่มีเครดิต (points > 0) มาก่อนร้านที่แต้มหมดเสมอ
    allActivePartners.sort((a, b) => {
      if (a.hasCredit !== b.hasCredit) return a.hasCredit ? -1 : 1;
      return b.points - a.points;
    });

    let bundlePartners = [];
    if (allActivePartners.length <= 150) {
      // ถ้าร้านมีไม่เกิน 150 ร้าน รวบทั้งหมดใส่ในก้อนเดียวเลย (ขนาดเพียง ~40-50KB)
      bundlePartners = allActivePartners;
    } else {
      // หากมีร้านค้าจำนวนมากในอนาคต (เช่น 1,000 - 2,000 ร้าน) คัด Curated Starter Bundle:
      // 1. ร้านคะแนนสูงสุด 5 อันดับแรก
      const topRated = [...allActivePartners]
        .sort((a, b) => b.points - a.points)
        .slice(0, 5);

      // 2. ร้านที่มีการเข้าชมบ่อย/ยอดนิยม 5 อันดับแรก
      const mostVisited = [...allActivePartners]
        .sort((a, b) => b.viewsCount - a.viewsCount)
        .slice(0, 5);

      // 3. ร้านตัวแทนกระจายตามพิกัด/โซน (Sample Pool 20-30 ร้าน)
      const partnerPool = allActivePartners.slice(0, 30);

      // รวมและตัดตัวซ้ำ
      const map = new Map();
      [...topRated, ...mostVisited, ...partnerPool].forEach(p => {
        if (!map.has(p.id)) map.set(p.id, p);
      });
      bundlePartners = Array.from(map.values());
    }

    const partnersBundlePayload = {
      chunkId: 'active_partners_bundle',
      type: 'ACTIVE_PARTNERS_BUNDLE',
      totalActivePartners: allActivePartners.length,
      bundledCount: bundlePartners.length,
      generatedAt: FieldValue.serverTimestamp(),
      items: bundlePartners
    };

    await db.collection("catalogs").doc("active_partners_bundle").set(partnersBundlePayload, { merge: true });
    results.activePartnersBundled = bundlePartners.length;

    // -------------------------------------------------------------
    // 6. อัปเดตเวอร์ชัน Metadata กลาง (Broadcast Sync Signal)
    // -------------------------------------------------------------
    const metaRef = db.collection("settings").doc("inventory_meta");
    await metaRef.set({
      version: FieldValue.increment(1),
      lastUpdated: FieldValue.serverTimestamp(),
      lastAction: 'nightly_chunk_guard_auto_rebuild',
      recentUpdatedSkus: []
    }, { merge: true });

    results.durationMs = Date.now() - startTime;
    console.log(`✅ [NightlyChunkGuard] Complete in ${results.durationMs}ms!`, results);

    return { success: true, ...results };
  } catch (error) {
    console.error("🔥 [NightlyChunkGuard] Error rebuilding chunks:", error);
    throw error;
  }
};

/**
 * ⏰ 1. Scheduled Cloud Function (Runs every day at 03:00 AM Bangkok Time)
 */
exports.nightlyChunkGuard = onSchedule({
  schedule: "0 3 * * *",
  timeZone: "Asia/Bangkok",
  region: "asia-southeast1",
  memory: "512MiB",
  timeoutSeconds: 300,
  retryCount: 3
}, async (event) => {
  const db = getFirestore();
  return await rebuildAllChunksLogic(db);
});

/**
 * ⚡ 2. HTTP On-Demand Trigger (For manual testing or admin on-demand trigger)
 */
exports.rebuildAllChunksManual = onRequest({
  region: "asia-southeast1",
  cors: true,
  memory: "512MiB",
  timeoutSeconds: 300
}, async (req, res) => {
  // 🛡️ Security Guard (Fail-Closed): Require configured CHUNK_REBUILD_SECRET
  const adminSecret = process.env.CHUNK_REBUILD_SECRET;
  if (!adminSecret) {
    console.error("🔥 [NightlyChunkGuard] CHUNK_REBUILD_SECRET is not configured.");
    return res.status(500).json({ status: "error", message: "Server misconfiguration: Secret not set" });
  }

  const authHeader = req.headers.authorization || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const providedKey = bearerToken || req.headers['x-admin-key'] || req.query?.secret || '';

  if (providedKey !== adminSecret) {
    return res.status(401).json({ status: "error", message: "Unauthorized: Missing or invalid secret key" });
  }

  const db = getFirestore();
  try {
    const summary = await rebuildAllChunksLogic(db);
    res.status(200).json({ status: "success", data: summary });
  } catch (error) {
    res.status(500).json({ status: "error", message: error.message });
  }
});
