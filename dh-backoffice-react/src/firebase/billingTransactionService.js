import { doc, serverTimestamp, runTransaction, increment, deleteDoc } from 'firebase/firestore';
import { db } from './config';
import { historyService } from './historyService';
import { gasStockService } from './gasStockService';
import { gasHistoryService } from './gasHistoryService';
import { getCreditPreloadRefs, adjustUserCreditWithTransaction } from './credit/creditActionService';
import { calculateEarnedPoints, getUserTier, fetchAndCacheRoleTiers } from './credit/creditFormatService';
import { unwrapCreditConfig } from 'dh-shared/src/utils/creditUtils';
import { withToastError } from '../utils/safeAsync';
import { getCollectionPath } from 'dh-shared/src/firebase/pathUtils';
import { resolveEffectiveBuffer, calculateNetTotal } from 'dh-shared';
import { calculateDetailedVat } from 'dh-shared/src/taxEngine';
import { syncRecentOrdersCatalog } from './orderSyncService';
import { upsertOrderInSearchIndex } from './orderSearchIndexService';
import { patchCachedCustomerLocally } from '../pages/Customers/services/customerCacheService';
import { applyOrderDeltaToActive30d } from '../pages/Customers/services/customerOrderStatsService';
import { resolveBillingStockSyncEnabled } from './billing/statusStockHandler';

const COLLECTION_NAME = getCollectionPath('orders');
const POINTS_RATE = 100;

// ==========================================
// 🛡️ Helper: Data Fetching (READS)
// ==========================================
async function fetchDependencies(transaction, orderData, statusLower) {
  const customerUid = orderData.customerInfo?.uid || orderData.customer?.uid || orderData.customer?.id || null;
  const existingOrderIdStr = String(orderData.orderId || '');
  const hasExistingOfficialId = existingOrderIdStr.startsWith('DH-') && !existingOrderIdStr.startsWith('DH-TEMP-');
  const oldDraftDocId = orderData.docId || orderData.id || (hasExistingOfficialId ? existingOrderIdStr : null);

  const aggregatedProductMap = new Map();
  for (const item of (orderData.items || [])) {
    const itemIdentifier = item.id || item.sku;
    if (itemIdentifier) {
      const qty = Math.max(1, Number(item.qty || 1));
      if (aggregatedProductMap.has(itemIdentifier)) {
        aggregatedProductMap.get(itemIdentifier).totalQty += qty;
      } else {
        aggregatedProductMap.set(itemIdentifier, {
          ref: doc(db, getCollectionPath('products'), itemIdentifier),
          itemIdentifier,
          totalQty: qty,
          item
        });
      }
    }
  }

  const terminalId = orderData.terminalId || 'O1'; // ใช้ O1 เป็น default หรือที่ส่งมา
  const yearStr = new Date().getFullYear().toString();
  const counterRef = doc(db, getCollectionPath('counters'), `receipt_sequence_global`);
  const isOfficialStatus = (statusLower !== 'draft');
  const needsOfficialId = (isOfficialStatus || Boolean(orderData.alwaysAssignOfficialId)) && !hasExistingOfficialId;

  const promoFreebieTargets = [];
  if (isOfficialStatus) {
    const promosList = Array.isArray(orderData.appliedPromotions)
      ? orderData.appliedPromotions
      : (orderData.appliedPromotion && orderData.appliedPromotion.id ? [orderData.appliedPromotion] : []);
    for (const promo of promosList) {
      if (promo.id) promoFreebieTargets.push({ type: 'promo', ref: doc(db, getCollectionPath('promotions'), promo.id) });
    }
    if (orderData.appliedFreebies && Array.isArray(orderData.appliedFreebies)) {
      for (const freebie of orderData.appliedFreebies) {
        if (freebie.id) promoFreebieTargets.push({ type: 'freebie', ref: doc(db, getCollectionPath('freebies'), freebie.id) });
      }
    }
  }

  // ⚡ Wave 1: Fetch all independent transaction reads in parallel (1 round-trip instead of 6-8 serial hops)
  const initialProductRefs = Array.from(aggregatedProductMap.values());
  const [
    oldDraftSnap,
    initialProductSnaps,
    settingsSnap,
    userSnap,
    counterSnap,
    promoFreebieRawSnaps
  ] = await Promise.all([
    oldDraftDocId ? transaction.get(doc(db, COLLECTION_NAME, oldDraftDocId)) : Promise.resolve(null),
    Promise.all(initialProductRefs.map(p => transaction.get(p.ref))),
    transaction.get(doc(db, getCollectionPath('settings'), 'inventory')),
    (customerUid && customerUid !== 'WALK-IN')
      ? transaction.get(doc(db, getCollectionPath('users'), customerUid))
      : Promise.resolve(null),
    needsOfficialId ? transaction.get(counterRef) : Promise.resolve(null),
    Promise.all(promoFreebieTargets.map(t => transaction.get(t.ref)))
  ]);

  if (customerUid && customerUid !== 'WALK-IN' && (!userSnap || !userSnap.exists())) {
    throw new Error("ไม่พบข้อมูลสมาชิกระบบ กรุณาตรวจสอบอีกครั้ง");
  }

  const promoFreebieSnaps = promoFreebieTargets.map((target, idx) => ({
    ...target,
    snap: promoFreebieRawSnaps[idx]
  }));

  const oldDraftData = oldDraftSnap?.exists() ? oldDraftSnap.data() : null;
  const alreadyStockDeducted = Boolean(oldDraftData?.isStockDeducted || orderData.isStockDeducted);

  const prevQtyMap = new Map();
  if (alreadyStockDeducted) {
    const prevItems = Array.isArray(oldDraftData?.items) && oldDraftData.items.length > 0
      ? oldDraftData.items
      : (Array.isArray(orderData.originalDeductedItems) ? orderData.originalDeductedItems : []);
    for (const prevItem of prevItems) {
      const prevId = prevItem.id || prevItem.sku;
      if (!prevId) continue;
      const pQty = Math.max(1, Number(prevItem.qty || prevItem.quantity || 1));
      prevQtyMap.set(prevId, (prevQtyMap.get(prevId) || 0) + pQty);
    }
  }

  // 🛡️ Wave 2 (Conditional): Only if editing an already-deducted bill where some items were removed
  const removedProductRefs = [];
  if (alreadyStockDeducted) {
    for (const [prevId] of prevQtyMap.entries()) {
      if (!aggregatedProductMap.has(prevId)) {
        const entry = {
          ref: doc(db, getCollectionPath('products'), prevId),
          itemIdentifier: prevId,
          totalQty: 0,
          item: { sku: prevId, qty: 0 }
        };
        aggregatedProductMap.set(prevId, entry);
        removedProductRefs.push(entry);
      }
    }
  }

  const removedProductSnaps = removedProductRefs.length > 0
    ? await Promise.all(removedProductRefs.map(p => transaction.get(p.ref)))
    : [];

  const productRefs = [...initialProductRefs, ...removedProductRefs];
  const productSnaps = [...initialProductSnaps, ...removedProductSnaps];

  return { productSnaps, productRefs, settingsSnap, userSnap, counterSnap, terminalId, yearStr, customerUid, promoFreebieSnaps, oldDraftData, alreadyStockDeducted, prevQtyMap };
}

async function fetchCreditPreloads(transaction, customerUid, finalOrderId, statusLower, existingUserSnap = null) {
  if (customerUid && customerUid !== 'WALK-IN' && (statusLower === 'paid' || statusLower === 'approved')) {
    const creditRefs = getCreditPreloadRefs(customerUid, 'earn', `TXP_${finalOrderId}`);
    const snaps = await Promise.all([
      creditRefs.txRef ? transaction.get(creditRefs.txRef) : Promise.resolve(null),
      transaction.get(creditRefs.settingsRef),
      existingUserSnap ? Promise.resolve(existingUserSnap) : transaction.get(creditRefs.userRef),
      // creditRefs.walletRef removed (Phase 4 Quota Optimization)
      transaction.get(creditRefs.activePartnerRef)
    ]);
    return { txSnap: snaps[0], settingsSnap: snaps[1], userSnap: snaps[2], activePartnerSnap: snaps[3] };
  }
  return null;
}

// ==========================================
// 🛡️ Helper: Validations & Calculations
// ==========================================
function validateStock(productSnaps, productRefs, defaultBuffer, actorName, statusLower, canBypass = false, alreadyStockDeducted = false, prevQtyMap = null) {
  const updates = [];
  productSnaps.forEach((snap, index) => {
    if (snap.exists()) {
      const currentStock = snap.data().stockQuantity || 0;
      const requiredQty = Number(productRefs[index].totalQty ?? productRefs[index].item?.qty ?? 0);
      const prevQty = alreadyStockDeducted && prevQtyMap ? (prevQtyMap.get(productRefs[index].itemIdentifier) || 0) : 0;
      const deltaQty = requiredQty - prevQty;
      if (deltaQty === 0) return;

      const isPosOrder = (actorName === 'POS' || actorName === 'POS_OFFLINE_SYNC');
      const bypassAllowed = isPosOrder || Boolean(canBypass);
      const itemBuffer = resolveEffectiveBuffer(snap.data().bufferStock, defaultBuffer);
      const checkLimit = bypassAllowed ? 0 : itemBuffer;

      if (deltaQty > 0 && (currentStock - deltaQty) < checkLimit && (statusLower === 'paid' || statusLower === 'on_account')) {
        const skuLabel = snap.data().sku || productRefs[index].itemIdentifier;
        throw new Error(bypassAllowed 
          ? `สินค้า ${skuLabel} สต็อกคงเหลือไม่เพียงพอ (คงเหลือ ${currentStock} ชิ้น, ต้องการเพิ่ม ${deltaQty} ชิ้น)`
          : `สินค้า ${skuLabel} สต็อกคงเหลือไม่เพียงพอ (ติด Buffer ${itemBuffer} ชิ้น, คงเหลือ ${currentStock} ชิ้น, ต้องการเพิ่ม ${deltaQty} ชิ้น)`);
      }
      updates.push({ ref: productRefs[index].ref, newQty: currentStock - deltaQty, soldInc: deltaQty, originalSnap: snap });
    }
  });
  return updates;
}

function calculateSecureTotal(orderData, productSnaps, statusLower) {
  const verifiedItems = (orderData.items || []).map((item) => {
    const dbProduct = productSnaps.find(snap => snap.id === (item.id || item.sku))?.data();
    const isWholesale = orderData.priceMode === 'wholesale';
    const dbSecurePrice = dbProduct 
      ? (isWholesale 
          ? (dbProduct.Price || dbProduct.retailPrice || item.price || 0) 
          : (dbProduct.retailPrice || dbProduct.Price || item.price || 0))
      : (item.price || 0);
    const secureName = dbProduct ? dbProduct.name : (item.name || item.itemName || 'Unknown Item');
    
    if (item.isFreebie) return { ...item, nameAtPurchase: item.itemName || secureName, priceAtPurchase: 0, price: 0, discount: 0, taxRate: 0 };
    // Respect cashier-edited unit price in Backoffice POS while retaining dbReferencePrice for audit
    const hasValidItemPrice = item.price !== undefined && item.price !== null && Number.isFinite(Number(item.price)) && Number(item.price) >= 0;
    const effectivePrice = hasValidItemPrice ? Math.max(0, Number(item.price)) : Math.max(0, Number(dbSecurePrice || 0));
    const cleanDiscount = Math.min(effectivePrice, Math.max(0, Number(item.discount || 0)));
    const baseWholesale = Number(item.baseWholesale ?? dbProduct?.Price ?? dbProduct?.retailPrice ?? effectivePrice);
    const baseRetail = Number(item.baseRetail ?? dbProduct?.retailPrice ?? dbProduct?.Price ?? effectivePrice);
    return {
      ...item,
      price: effectivePrice,
      discount: cleanDiscount,
      retailPrice: effectivePrice,
      priceAtPurchase: effectivePrice,
      dbReferencePrice: dbSecurePrice,
      baseWholesale,
      baseRetail,
      nameAtPurchase: secureName
    };
  });

  const shippingCost = Number(orderData.summary?.shippingFee ?? orderData.shippingFee ?? 0);
  const otherFeeAmount = Number(orderData.summary?.otherFeeAmount ?? orderData.otherFeeAmount ?? 0);
  const rawVatType = (orderData.summary?.vatType || orderData.vatType || 'exempt').toLowerCase();
  const isExemptVat = rawVatType === 'exempt' || rawVatType === 'none' || rawVatType === 'ไม่มี vat';
  const isVatOnShipping = Boolean(orderData.vatOnShipping ?? orderData.summary?.vatOnShipping ?? false);

  const manualBillDiscount = Number(orderData.summary?.manualDiscount ?? orderData.overallDiscount ?? 0);
  const promoList = Array.isArray(orderData.appliedPromotions) ? orderData.appliedPromotions : (orderData.appliedPromotion ? [orderData.appliedPromotion] : []);
  const hasDynamicPromos = promoList.length > 0;

  // 🛡️ Double-Discount Prevention:
  // 1) priceEngine.calculateItemTotal now deducts item.discount per line, so discountAmount MUST NOT re-include itemDiscounts.
  // 2) If dynamic promotions are passed, calculateNetTotal recalculates totalPromoDiscount, so pass only manualBillDiscount.
  const discountToPass = hasDynamicPromos 
    ? manualBillDiscount
    : (manualBillDiscount + Number(orderData.promoDiscount || 0));

  // Calculate product-only net first (shipping & VAT handled canonically by calculateDetailedVat)
  const calculatedPrices = calculateNetTotal({
    items: verifiedItems,
    shippingCost: 0,
    otherFeeAmount: 0,
    discountAmount: discountToPass,
    promotions: orderData.appliedPromotions || []
  });

  let taxableSubTotal = 0;
  verifiedItems.forEach((item) => {
    if (item.isFreebie) return;
    const qty = Math.max(0, Number(item.qty ?? item.quantity ?? 1));
    const lineAmt = Math.max(0, Number(item.price || 0) - Number(item.discount || 0)) * qty;
    const itemHasTax = (item.taxRate !== undefined && item.taxRate !== null)
      ? Number(item.taxRate) > 0
      : !isExemptVat;
    if (itemHasTax) taxableSubTotal += lineAmt;
  });

  const productNet = calculatedPrices.netTotal;
  const taxableProductNet = calculatedPrices.subtotal > 0
    ? Math.round((productNet * (taxableSubTotal / calculatedPrices.subtotal)) * 100) / 100
    : 0;

  const vatResult = calculateDetailedVat({
    productNet,
    taxableProductNet,
    shippingFee: shippingCost,
    vatType: rawVatType,
    vatOnShipping: isVatOnShipping,
    vatRate: 7
  });

  // 🎯 Post-Tax/Shipping Adjustment: ยอดอื่นๆ (+/-) คิดท้ายสุด
  const finalSecureNetTotal = Math.max(0, Math.round((vatResult.netTotal + otherFeeAmount) * 100) / 100);

  const reportedNetTotal = Number(orderData.summary?.finalTotal || orderData.finalTotal || orderData.netTotal || 0);
  if (statusLower === 'paid' && Math.abs(finalSecureNetTotal - reportedNetTotal) > 2) {
    console.warn("POS Price mismatch detected. Using secure server-side price.");
  }
  return { 
    finalSecureNetTotal, 
    verifiedItems,
    calculatedSubtotal: calculatedPrices.subtotal || 0,
    effectiveTotalDiscount: calculatedPrices.discountAmount || 0,
    calculatedShipping: shippingCost || 0,
    calculatedVat: vatResult.vatAmount || 0
  };
}

function calculateWalletAndPoints(orderData, userSnap, finalSecureNetTotal, statusLower, creditPreloadSnaps = null, alreadyWalletDeducted = false, prevWalletUsed = 0) {
  let walletToUse = Number(orderData.summary?.walletUsed ?? orderData.walletUsedAmount ?? orderData.walletUsed ?? orderData.calculationLog?.usedWallet ?? 0);
  if (Number.isNaN(walletToUse) || walletToUse < 0) walletToUse = 0;
  
  // ✅ [SECURITY FIX] ป้องกันการใส่ตัวเลข walletUsed มาเกินยอดบิลจริงๆ (ป้องกันหัก Wallet ลูกค้าหมดกระเป๋า)
  walletToUse = Math.min(walletToUse, finalSecureNetTotal);
  
  // 1. ดึงแต้มจากระบบตะกร้าออนไลน์ก่อน ถ้ามีการคำนวณไว้
  const amountForPoints = Math.max(0, finalSecureNetTotal - walletToUse);
  let earnedPoints = Number(orderData.pendingCredits || 0);
  if (earnedPoints >= amountForPoints && amountForPoints > 0) {
    earnedPoints = 0;
  }
  
  if (userSnap && userSnap.exists()) {
    const currentWallet = Number(userSnap.data().walletBalance || 0);
    const additionalWalletNeeded = alreadyWalletDeducted
      ? Math.max(0, Math.round((walletToUse - prevWalletUsed) * 100) / 100)
      : walletToUse;
    if ((statusLower === 'paid' || statusLower === 'approved') && additionalWalletNeeded > 0 && currentWallet < additionalWalletNeeded) {
      throw new Error("ยอดเงินค้างในระบบ (Wallet) ไม่เพียงพอ");
    }
    
    // 2. ถ้าไม่มี ค่อยคำนวณเอง (กรณีมาจาก POS สร้างบิลเอง)
    if ((statusLower === 'paid' || statusLower === 'approved') && earnedPoints <= 0) {
      // ใช้ amountForPoints จากด้านบน (Math.max(0, finalSecureNetTotal - walletToUse))
      if (amountForPoints > 0) {
        const settingsSnap = creditPreloadSnaps?.settingsSnap;
        if (settingsSnap && settingsSnap.exists()) {
            const settingsData = settingsSnap.data() || {};
            const creditConfig = unwrapCreditConfig(settingsSnap.data());
            const userData = userSnap.data() || {};
            const userTotalAccumulatedPoints = Number(userData.totalAccumulatedPoints ?? userData.creditPoints ?? 0);
            
            // คำนวณแต้มด้วย Tier Multiplier อย่างถูกต้อง
            earnedPoints = calculateEarnedPoints(amountForPoints, creditConfig, orderData.items || [], userTotalAccumulatedPoints);
        } else {
            // Fallback
            earnedPoints = Math.floor(amountForPoints / POINTS_RATE);
        }
      }
    }
  }
  return { walletToUse, earnedPoints };
}

// ==========================================
// 🚀 Main Service
// ==========================================
export const billingTransactionService = {
  createOrder: async (orderData, actorUid, actorName) => {
    return withToastError((async () => {
      let finalOrderId = orderData.orderId;
      let newDocId = null;
      let successfulUpdates = [];
      let logsToPost = [];
      let updatedCreditPoints = null;
      let active30dDelta = null;
      let preservedCreatedAt = orderData.createdAt || null;
      const statusLower = (orderData.orderStatus || orderData.status || '').toLowerCase();
      const customerUid = orderData.customerInfo?.uid || orderData.customer?.uid || orderData.customer?.id || null;
      // ⚡ Preload Role Tier Config into memory cache (0 reads if already cached)
      if (customerUid && customerUid !== 'WALK-IN' && (statusLower === 'paid' || statusLower === 'approved')) {
        await fetchAndCacheRoleTiers().catch(() => {});
      }

      try {
        await runTransaction(db, async (transaction) => {
          successfulUpdates = []; 
          logsToPost = [];
          
          // 1. Fetch Dependencies (READS)
          const deps = await fetchDependencies(transaction, orderData, statusLower);
          const { productSnaps, productRefs, settingsSnap, userSnap, counterSnap, terminalId, yearStr, promoFreebieSnaps, oldDraftData, alreadyStockDeducted, prevQtyMap } = deps;
          preservedCreatedAt = oldDraftData?.createdAt || orderData.createdAt || null;
          
          // 2. Generate Order ID (Always use official DH-YY-XXXX; reuse existing official ID when editing)
          const isOnAccount = (statusLower === 'on_account');
          const existingIdStr = String(finalOrderId || '');
          const hasExistingOfficialId = existingIdStr.startsWith('DH-') && !existingIdStr.startsWith('DH-TEMP-');
          const shouldAssignOfficialId = (statusLower !== 'draft') || Boolean(orderData.alwaysAssignOfficialId);
          let shouldIncrementCounter = false;
          if (shouldAssignOfficialId && !hasExistingOfficialId) {
            const currentSeq = (counterSnap?.exists() ? counterSnap.data()[yearStr] || 0 : 0) + 1;
            const paddedSeq = String(currentSeq).padStart(4, '0');
            finalOrderId = `DH-${yearStr.slice(2)}-${paddedSeq}`;
            shouldIncrementCounter = true;
          } else if (!hasExistingOfficialId && (!finalOrderId || (!finalOrderId.startsWith('DH-') && !finalOrderId.startsWith('TEMP-')))) {
            const rand4 = Math.floor(1000 + Math.random() * 9000);
            finalOrderId = `DH-TEMP-${rand4}`;
          }

          const creditPreloadSnaps = await fetchCreditPreloads(transaction, customerUid, finalOrderId, statusLower, userSnap);
          
          // 3. Validate & Calculate Logic
          const defaultBuffer = settingsSnap.exists() ? (settingsSnap.data().defaultBufferStock ?? 2) : 2;
          const canBypassBuffer = Boolean(
            orderData?.canBypassBuffer ||
            orderData?.canBypassBufferStock ||
            orderData?.channel === 'pos' ||
            orderData?.source === 'pos'
          );
          const alreadyWalletDeducted = Boolean(
            oldDraftData?.isWalletDeducted ||
            orderData.isWalletDeducted ||
            (oldDraftData?.isWebOrder && Number(oldDraftData?.calculationLog?.usedWallet || oldDraftData?.walletUsed || 0) > 0)
          );
          const alreadyQuotaDeducted = Boolean(
            oldDraftData?.isPromoQuotaDeducted ||
            oldDraftData?.isWebOrder ||
            orderData.isPromoQuotaDeducted
          );
          const prevPromoIds = new Set(
            (Array.isArray(oldDraftData?.appliedPromotions) ? oldDraftData.appliedPromotions : [])
              .map(p => p?.id)
              .filter(Boolean)
          );
          const prevFreebieQtyMap = new Map();
          const prevFreebieList = Array.isArray(oldDraftData?.appliedFreebies) && oldDraftData.appliedFreebies.length > 0
            ? oldDraftData.appliedFreebies
            : (Array.isArray(oldDraftData?.calculationLog?.freebies) ? oldDraftData.calculationLog.freebies : []);
          prevFreebieList.forEach(f => {
            if (f?.id) {
              prevFreebieQtyMap.set(f.id, Number(f.calculatedQty || f.qty || 1));
            }
          });

          // 🚀 Live Master Switch (settings/inventory.enableBillingStockSync, default false):
          // Controlled via Manager Settings (/managers/buffer) with 0 extra Firestore reads (settingsSnap already preloaded in Wave 1).
          const isStockSyncEnabled = resolveBillingStockSyncEnabled(settingsSnap);
          const skipStockDeduction = !isStockSyncEnabled || statusLower === 'draft' || orderData.skipStockDeduction === true;
          const updates = skipStockDeduction
            ? []
            : validateStock(productSnaps, productRefs, defaultBuffer, actorName, statusLower, canBypassBuffer, alreadyStockDeducted, prevQtyMap);
          const { 
            finalSecureNetTotal, 
            verifiedItems,
            calculatedSubtotal,
            effectiveTotalDiscount,
            calculatedShipping,
            calculatedVat
          } = await calculateSecureTotal(orderData, productSnaps, statusLower);
          const prevWalletUsed = alreadyWalletDeducted
            ? Math.max(0, Number(oldDraftData?.walletUsedAmount ?? oldDraftData?.walletUsed ?? oldDraftData?.summary?.walletUsed ?? oldDraftData?.calculationLog?.usedWallet ?? 0))
            : 0;
          const { walletToUse, earnedPoints } = calculateWalletAndPoints(orderData, userSnap, finalSecureNetTotal, statusLower, creditPreloadSnaps, alreadyWalletDeducted, prevWalletUsed);

          // 4. Perform Updates (WRITES)
          const shouldDeductOnCreate = statusLower === 'paid' || statusLower === 'approved' || isOnAccount || statusLower === 'pending';
          if (shouldDeductOnCreate) {
            if (!skipStockDeduction) {
              updates.forEach(u => {
                transaction.update(u.ref, { stockQuantity: u.newQty, 'stats.sold': increment(u.soldInc || 0) });
                successfulUpdates.push({ ...u.originalSnap.data(), sku: u.ref.id, stockQuantity: u.newQty });
                
                logsToPost.push({
                  inventorySync: {
                    level: 'INFO',
                    module: 'INVENTORY_SYNC',
                    action: 'DETECT_SNAPSHOT',
                    target: { id: 'DET-' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '-' + new Date().toTimeString().slice(0, 8).replace(/:/g, '') },
                    actorOverride: { uid: actorUid, name: 'System/Staff' },
                    details: { summary: { decreased: 1 }, decreased: [{ sku: u.ref.id, diff: -u.soldInc }] }
                  },
                  billing: {
                    level: 'INFO',
                    module: 'Billing',
                    action: 'SALE',
                    actor: { uid: actorUid, name: 'System/Staff' },
                    target: { id: u.ref.id, name: u.originalSnap.data()?.name || 'Unknown', type: 'Product' },
                    details: { type: 'ขายออก', qtyChange: -u.soldInc, reference: 'PLACEHOLDER_ORDER_ID', legacy_details: 'PLACEHOLDER_DETAILS' }
                  }
                });
              });
            }
            
            // 🎯 Deduct Promo/Freebie Quota Securely (with web-order double-deduction guard)
            for (const item of promoFreebieSnaps) {
                if (item.snap && item.snap.exists()) {
                    if (item.type === 'promo' && alreadyQuotaDeducted && prevPromoIds.has(item.snap.id)) {
                        continue;
                    }
                    const requestedQty = item.type === 'freebie'
                        ? Number((orderData.appliedFreebies || []).find(f => f.id === item.snap.id)?.qty || 1)
                        : 1;
                    const prevDeductedQty = (item.type === 'freebie' && alreadyQuotaDeducted)
                        ? (prevFreebieQtyMap.get(item.snap.id) || 0)
                        : 0;
                    const qtyToDeduct = requestedQty - prevDeductedQty;
                    if (qtyToDeduct <= 0) continue;

                    const data = item.snap.data();
                    if (data.quotaLimit && data.quotaLimit > 0) {
                        const currentUsed = data.quotaUsed || 0;
                        if (currentUsed + qtyToDeduct > data.quotaLimit) {
                            throw new Error(`สร้างบิลไม่สำเร็จ: สิทธิ์${item.type === 'promo' ? 'โปรโมชัน' : 'ของแถม'} "${data.title || data.name || item.snap.id}" เต็มแล้ว (เหลือ 0 สิทธิ์)`);
                        }
                    }
                    transaction.update(item.ref, { quotaUsed: increment(qtyToDeduct) });
                }
            }
          }

          const newOrderRef = doc(db, COLLECTION_NAME, finalOrderId);
          newDocId = newOrderRef.id;

          // 🧹 If upgrading a temp draft to a final order (finalOrderId), mark old temp draft doc as superseded (prevents permission-denied errors on checkout)
          const oldDraftDocId = orderData.docId || orderData.id;
          if (oldDraftDocId && oldDraftDocId !== finalOrderId && String(oldDraftDocId).startsWith('DH-TEMP-')) {
            const oldDraftRef = doc(db, COLLECTION_NAME, oldDraftDocId);
            transaction.set(oldDraftRef, {
              status: 'superseded',
              orderStatus: 'superseded',
              isDraft: false,
              isVoid: true,
              supersededBy: finalOrderId,
              updatedAt: serverTimestamp()
            }, { merge: true });
          } else if (orderData.id && orderData.id !== finalOrderId) {
            const oldDraftRef = doc(db, COLLECTION_NAME, orderData.id);
            transaction.set(oldDraftRef, {
              status: 'superseded',
              orderStatus: 'superseded',
              isDraft: false,
              isVoid: true,
              supersededBy: finalOrderId,
              updatedAt: serverTimestamp()
            }, { merge: true });
          }

          if (shouldIncrementCounter) {
            transaction.set(doc(db, getCollectionPath('counters'), `receipt_sequence_global`), { [yearStr]: (counterSnap?.data()?.[yearStr] || 0) + 1, updatedAt: serverTimestamp() }, { merge: true });
          }

          const dataToSave = { ...orderData };
          if (userSnap && userSnap.exists()) {
            const uData = userSnap.data() || {};
            if (dataToSave.customer) {
              dataToSave.customer.role = uData.role || uData.rank || 'Customer';
              dataToSave.customer.rank = uData.rank || uData.role || 'Customer';
              dataToSave.customer.tier = getUserTier(Number(uData.totalAccumulatedPoints || uData.creditPoints || 0))?.name || 'Member';
            }
          }
          if (dataToSave.customer) dataToSave.customer.displayName = dataToSave.customer.displayName || dataToSave.customer.accountName || '';
          if (dataToSave.customerInfo) dataToSave.customerInfo.displayName = dataToSave.customerInfo.displayName || dataToSave.customerInfo.accountName || '';
          if (dataToSave.summary) { dataToSave.summary.finalTotal = finalSecureNetTotal; dataToSave.summary.netTotal = finalSecureNetTotal; }
          
          // 📦 Extract unique item SKUs for direct Firestore indexing & search
          const itemSkus = Array.from(new Set(
            (verifiedItems || [])
              .map(i => String(i.sku || i.id || '').trim().toUpperCase())
              .filter(Boolean)
          ));

          const isPaidOrApproved = (statusLower === 'paid' || statusLower === 'approved');
          const isOfficialOrder = isPaidOrApproved || isOnAccount;
          const walletDelta = isPaidOrApproved
            ? Math.round((walletToUse - prevWalletUsed) * 100) / 100
            : (alreadyWalletDeducted && prevWalletUsed > 0 ? -prevWalletUsed : 0);
          const isWalletDeducted = isPaidOrApproved ? walletToUse > 0 : false;
          const alreadyPointsAwarded = Boolean(
            oldDraftData?.pointsAwarded ||
            orderData.pointsAwarded ||
            creditPreloadSnaps?.txSnap?.exists()
          );
          const effectiveEarnedPoints = isPaidOrApproved
            ? (alreadyPointsAwarded ? Number(oldDraftData?.earnedPoints ?? earnedPoints) : earnedPoints)
            : 0;
          const validCustomerUid = (customerUid && customerUid !== 'WALK-IN') ? customerUid : null;

          const isWebOrder = Boolean(dataToSave.isWebOrder || orderData.isWebOrder || dataToSave.channel === 'storefront' || orderData.channel === 'storefront');
          const channel = dataToSave.channel || orderData.channel || (isWebOrder ? 'storefront' : 'pos');
          const source = dataToSave.source || orderData.source || (isWebOrder ? 'storefront' : 'pos');

          transaction.set(newOrderRef, {
            ...dataToSave, 
            userId: validCustomerUid || dataToSave.userId || null,
            customerId: validCustomerUid || dataToSave.customerId || null,
            isWebOrder,
            channel,
            source,
            items: verifiedItems, 
            itemSkus,
            orderId: finalOrderId, 
            orderStatus: isPaidOrApproved ? (statusLower === 'approved' ? 'approved' : 'paid') : (isOnAccount ? 'on_account' : (dataToSave.orderStatus || 'Draft')),
            status: isPaidOrApproved ? (statusLower === 'approved' ? 'approved' : 'paid') : (isOnAccount ? 'on_account' : (dataToSave.status || 'Draft')),
            paymentStatus: isPaidOrApproved ? 'paid' : (isOnAccount ? 'on_account' : (dataToSave.paymentStatus || 'unpaid')),
            isCreditBill: Boolean(isOnAccount || dataToSave.isCreditBill),
            fulfillmentStatus: isOfficialOrder 
              ? ((dataToSave.fulfillmentType === 'StorePickup' || dataToSave.shippingMethod === 'pickup') ? 'ready_for_pickup' : 'pending_packing')
              : (dataToSave.fulfillmentStatus || 'pending_payment_verification'),
            earnedPoints: effectiveEarnedPoints, 
            walletUsedAmount: walletToUse, 
            isStockDeducted: (shouldDeductOnCreate && !skipStockDeduction) || alreadyStockDeducted, 
            isPromoQuotaDeducted: shouldDeductOnCreate || alreadyQuotaDeducted,
            isWalletDeducted: isWalletDeducted,
            updatedAt: serverTimestamp(), 
            createdBy: actorUid || dataToSave.createdBy, 
            creatorName: actorName || dataToSave.creatorName, 
            staffNickname: actorName || dataToSave.staffNickname || 'พนักงาน',
            staffUid: actorUid || dataToSave.staffUid || null,
            draftOrderId: (oldDraftDocId && oldDraftDocId !== finalOrderId) ? oldDraftDocId : (dataToSave.draftOrderId || null),
            originalDraftId: (oldDraftDocId && oldDraftDocId !== finalOrderId) ? oldDraftDocId : (dataToSave.originalDraftId || null),
            finalTotal: finalSecureNetTotal, 
            netTotal: finalSecureNetTotal,
            totals: {
              subtotal: calculatedSubtotal,
              discount: effectiveTotalDiscount,
              shipping: calculatedShipping,
              vat: calculatedVat,
              otherFeeAmount: Number(orderData.summary?.otherFeeAmount ?? orderData.otherFeeAmount ?? 0),
              netTotal: finalSecureNetTotal,
              grandTotal: finalSecureNetTotal
            },
            ...((earnedPoints > 0 && isPaidOrApproved) || alreadyPointsAwarded ? { pointsAwarded: true, pendingCredits: 0 } : {}),
            createdAt: oldDraftData?.createdAt || orderData.createdAt || serverTimestamp()
          }, { merge: true });

          const prevStatusLower = String(oldDraftData?.orderStatus || oldDraftData?.status || '').toLowerCase();
          const wasAlreadyPaid = (prevStatusLower === 'paid' || prevStatusLower === 'approved');
          const statsDate =
            oldDraftData?.createdAt?.toDate?.() ||
            (oldDraftData?.createdAt?.seconds ? new Date(oldDraftData.createdAt.seconds * 1000) : null) ||
            new Date();
          const yyyyMM = `${statsDate.getFullYear()}-${String(statsDate.getMonth() + 1).padStart(2, '0')}`;
          const yyyyMMdd = `${yyyyMM}-${String(statsDate.getDate()).padStart(2, '0')}`;
          const prevTotal = Number(oldDraftData?.netTotal ?? oldDraftData?.finalTotal ?? 0);

          active30dDelta = null;
          if (isPaidOrApproved) {
            if (!wasAlreadyPaid) {
              transaction.set(doc(db, getCollectionPath('sales_stats'), yyyyMM), { totalSales: increment(finalSecureNetTotal), orderCount: increment(1), updatedAt: serverTimestamp() }, { merge: true });
              transaction.set(doc(db, getCollectionPath('sales_stats'), yyyyMMdd), { date: yyyyMMdd, totalSales: increment(finalSecureNetTotal), orderCount: increment(1), updatedAt: serverTimestamp() }, { merge: true });
              active30dDelta = { salesDelta: finalSecureNetTotal, countDelta: 1, orderTimestamp: statsDate.getTime() };
            } else {
              const salesDelta = Math.round((finalSecureNetTotal - prevTotal) * 100) / 100;
              if (salesDelta !== 0) {
                transaction.set(doc(db, getCollectionPath('sales_stats'), yyyyMM), { totalSales: increment(salesDelta), updatedAt: serverTimestamp() }, { merge: true });
                transaction.set(doc(db, getCollectionPath('sales_stats'), yyyyMMdd), { date: yyyyMMdd, totalSales: increment(salesDelta), updatedAt: serverTimestamp() }, { merge: true });
                active30dDelta = { salesDelta, countDelta: 0, orderTimestamp: statsDate.getTime() };
              }
            }
          } else if (wasAlreadyPaid && prevTotal > 0) {
            // Reverted a Paid order back to Draft/Pending/OnAccount: deduct previous total from original date's sales_stats
            transaction.set(doc(db, getCollectionPath('sales_stats'), yyyyMM), { totalSales: increment(-prevTotal), orderCount: increment(-1), updatedAt: serverTimestamp() }, { merge: true });
            transaction.set(doc(db, getCollectionPath('sales_stats'), yyyyMMdd), { date: yyyyMMdd, totalSales: increment(-prevTotal), orderCount: increment(-1), updatedAt: serverTimestamp() }, { merge: true });
            active30dDelta = { salesDelta: -prevTotal, countDelta: -1, orderTimestamp: statsDate.getTime() };
          }

          if (customerUid && customerUid !== 'WALK-IN' && userSnap?.exists()) {
            const userRef = doc(db, getCollectionPath('users'), customerUid);
            const customerUpdates = {
              lastOrderDate: serverTimestamp(),
              lastOrderId: finalOrderId,
              updatedAt: serverTimestamp()
            };

            // 🛡️ Atomic Wallet Spend / Refund Delta (handles initial payment, edits to wallet amount, and revert from Paid)
            if (walletDelta > 0) {
              const currentWallet = Number(userSnap.data()?.walletBalance || 0);
              const balanceAfter = Math.max(0, Math.round((currentWallet - walletDelta) * 100) / 100);
              const txId = alreadyWalletDeducted ? `TXW_POS_${finalOrderId}_ADJ_${Date.now()}` : `TXW_POS_${finalOrderId}`;
              const walletTxRef = doc(db, getCollectionPath('users'), customerUid, 'wallet_transactions', txId);

              customerUpdates.walletBalance = balanceAfter;
              customerUpdates.lastWalletTxId = txId;

              transaction.set(walletTxRef, {
                transactionId: txId, 
                type: 'SPEND', 
                amount: walletDelta, 
                balanceAfter: balanceAfter,
                status: 'SUCCESS',
                note: alreadyWalletDeducted
                  ? `หักส่วนต่าง Wallet เพิ่มเติม (แก้ไขบิล ${finalOrderId})`
                  : `หักจาก DH ค้างยอดสำหรับชำระค่าสินค้า (บิล ${finalOrderId})`, 
                operatorUid: actorUid || 'System', 
                timestamp: serverTimestamp()
              });
            } else if (walletDelta < 0) {
              const refundDelta = Math.abs(walletDelta);
              const currentWallet = Number(userSnap.data()?.walletBalance || 0);
              const balanceAfter = Math.round((currentWallet + refundDelta) * 100) / 100;
              const txId = `TXW_POS_REF_${finalOrderId}_${Date.now()}`;
              const walletTxRef = doc(db, getCollectionPath('users'), customerUid, 'wallet_transactions', txId);

              customerUpdates.walletBalance = balanceAfter;
              customerUpdates.lastWalletTxId = txId;

              transaction.set(walletTxRef, {
                transactionId: txId,
                type: 'REFUND',
                amount: refundDelta,
                balanceAfter: balanceAfter,
                status: 'SUCCESS',
                note: isPaidOrApproved
                  ? `คืนส่วนต่าง Wallet (แก้ไขบิล ${finalOrderId})`
                  : `คืนเงินเข้า Wallet (เปลี่ยนสถานะบิล ${finalOrderId} จากชำระแล้ว)`,
                operatorUid: actorUid || 'System',
                timestamp: serverTimestamp()
              });
            }

            transaction.update(userRef, customerUpdates);

            if (earnedPoints > 0 && isPaidOrApproved && !alreadyPointsAwarded) {
              const creditRes = await adjustUserCreditWithTransaction(transaction, customerUid, earnedPoints, 'earn', 'ได้รับจากการซื้อสินค้า', actorUid, `TXP_${finalOrderId}`, creditPreloadSnaps);
              if (creditRes && typeof creditRes.newBalance === 'number') updatedCreditPoints = creditRes.newBalance;
            }
          }
        });
      } catch (error) {
        console.error("🔥 Error in billingTransactionService createOrder runTransaction:", error);
        throw error;
      }
      
      // 5. Post-Transaction Effects (Non-blocking background GAS backup sync)
      if (successfulUpdates.length > 0) {
        successfulUpdates.forEach(p => gasStockService.queueUpdate(p));
        gasStockService.forceSync().catch(err =>
          console.warn('[GAS Stock] Background backup sync warning:', err)
        );
      }

      if (logsToPost.length > 0) {
        logsToPost.forEach(log => {
          const billingLog = { ...log.billing };
          const sku = billingLog.target?.id || '';
          billingLog.details.sku = sku;
          billingLog.details.reference = finalOrderId;
          billingLog.details.legacy_details = sku ? `[${sku}] ขายออกบิล ${finalOrderId}` : `ขายออกบิล ${finalOrderId}`;
          
          gasHistoryService.log(log.inventorySync);
          gasHistoryService.log(billingLog);
        });
      }

      await historyService.addLog('Billing', 'Create', finalOrderId, `สร้างบิลใหม่ ยอดสุทธิ ฿${(orderData.finalTotal ?? orderData.netTotal ?? 0).toLocaleString()}`, actorUid);

      // ⚡ Background Cache Sync: Refresh catalogs/recent_orders so new order appears on dashboard immediately
      syncRecentOrdersCatalog(finalOrderId).catch(e => console.warn("[OrderSync] Background catalog sync error:", e));
      upsertOrderInSearchIndex(
        {
          ...orderData,
          id: finalOrderId,
          orderId: finalOrderId,
          receiptDate: orderData.receiptDate || orderData.date || null,
          createdAt: preservedCreatedAt || Date.now()
        },
        finalOrderId
      ).catch(() => {});

      // ⚡ Zero-Write Local Customer Cache Patch (authoritative users/{uid} already updated in transaction)
      if (customerUid && customerUid !== 'WALK-IN') {
        const customerPayload = {
          uid: customerUid,
          id: customerUid,
          lastOrderDate: Date.now(),
          ...(updatedCreditPoints !== null ? { creditPoints: updatedCreditPoints, points: updatedCreditPoints } : {})
        };
        patchCachedCustomerLocally(customerPayload).catch(() => {});
      }

      // ⚡ Real-Time 30D PAID OUT Delta Sync (1 Read + 1 Write to catalogs/customers_active_30d)
      if (active30dDelta && (active30dDelta.salesDelta !== 0 || active30dDelta.countDelta !== 0)) {
        applyOrderDeltaToActive30d({
          customerUid,
          accountId: orderData.customer?.accountId || orderData.customerInfo?.accountId || null,
          phone: orderData.customer?.phone || orderData.customerInfo?.phone || orderData.walkInPhone || null,
          salesDelta: active30dDelta.salesDelta,
          countDelta: active30dDelta.countDelta,
          orderTimestamp: active30dDelta.orderTimestamp
        }).catch(() => {});
      }

      // 🧹 Best-effort cleanup of old temp draft (firestore.rules allows deleting superseded / DH-TEMP-* directly — saves 1 extra write)
      const oldDraftDocId = orderData.docId || orderData.id;
      if (oldDraftDocId && oldDraftDocId !== finalOrderId && String(oldDraftDocId).startsWith('DH-TEMP-')) {
        deleteDoc(doc(db, COLLECTION_NAME, oldDraftDocId)).catch(() => {});
      }

      return { id: newDocId, orderId: finalOrderId };
    })(), "เกิดข้อผิดพลาดในการสร้างบิล");
  }
};
