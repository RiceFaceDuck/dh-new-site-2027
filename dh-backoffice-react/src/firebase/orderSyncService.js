import { collection, query, orderBy, limit, getDocs, doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from './config';
import { getCollectionPath } from 'dh-shared/src/firebase/pathUtils';
import { writeCachedOrders } from './orderCacheService';

let inFlightSyncPromise = null;
let lastSyncTimestamp = 0;
const SYNC_THROTTLE_MS = 2000; // Deduplicate calls within 2000ms window

/**
 * 🚀 Sync and Bundle the latest 50 Orders into `catalogs/recent_orders`
 * Plan A Quota Shield: Billing dashboards now use a persistent Singleton Realtime Feed
 * on `orders` (0 reads on tab switch, 1 read per new order delta).
 * Background calls without `{ force: true }` are now 0-Read no-ops to eliminate 50 reads/order waste.
 */
export const syncRecentOrdersCatalog = async (arg = null) => {
  const isForced = Boolean(arg && typeof arg === 'object' && arg.force === true);
  if (!isForced) {
    return { success: true, skipped: true, reason: 'SINGLETON_REALTIME_PRIMARY' };
  }

  if (inFlightSyncPromise) {
    return inFlightSyncPromise;
  }

  const now = Date.now();
  if (now - lastSyncTimestamp < SYNC_THROTTLE_MS) {
    return { success: true, count: 50, throttled: true };
  }

  inFlightSyncPromise = (async () => {
    try {
      const ordersCol = collection(db, getCollectionPath('orders'));
      const q = query(ordersCol, orderBy('createdAt', 'desc'), limit(50));
      const snapshot = await getDocs(q);

      if (snapshot.empty) {
        console.log("No orders found to bundle into recent_orders catalog.");
        return { success: true, count: 0 };
      }

    const bundledOrders = snapshot.docs
      .filter(docSnap => {
        const d = docSnap.data();
        const stat = String(d.status || d.orderStatus || '').toLowerCase();
        return stat !== 'superseded';
      })
      .map(docSnap => {
      const d = docSnap.data();
      
      // Normalize timestamp to epoch ms for lightweight storage
      let createdTime = Date.now();
      if (d.createdAt) {
        if (typeof d.createdAt.toMillis === 'function') createdTime = d.createdAt.toMillis();
        else if (typeof d.createdAt.toDate === 'function') createdTime = d.createdAt.toDate().getTime();
        else if (d.createdAt.seconds) createdTime = d.createdAt.seconds * 1000;
        else if (typeof d.createdAt === 'number') createdTime = d.createdAt;
        else {
          const parsed = new Date(d.createdAt).getTime();
          if (!isNaN(parsed)) createdTime = parsed;
        }
      }

      // Extract lightweight items
      const items = Array.isArray(d.items) ? d.items.map(i => ({
        sku: i.sku || i.productCode || i.code || '',
        name: i.name || i.productName || i.title || '',
        qty: Number(i.qty || i.quantity || 1),
        price: Number(i.price || 0),
        discount: Number(i.discount || 0)
      })) : [];

      const rawOrderId = String(d.orderId || docSnap.id || '');
      const normalizedOrderId = rawOrderId.replace(/^DH-TEMP-\d{6}-\d{6}-(\d{4})$/, 'DH-TEMP-$1');
      const isTempDraft = normalizedOrderId.startsWith('DH-TEMP-') && !['paid', 'approved', 'completed', 'cancelled', 'void'].includes(String(d.orderStatus || d.status || '').toLowerCase());

      return {
        id: docSnap.id,
        orderId: normalizedOrderId,
        draftOrderId: d.draftOrderId || d.originalDraftId || null,
        originalDraftId: d.originalDraftId || d.draftOrderId || null,
        orderStatus: isTempDraft ? 'Draft' : (d.orderStatus || d.status || 'pending'),
        status: isTempDraft ? 'Draft' : (d.status || d.orderStatus || 'pending'),
        paymentStatus: d.paymentStatus || 'unpaid',
        paymentMethod: d.paymentMethod || d.paymentType || 'Transfer',
        bankAccount: d.bankAccount || d.paymentDetails?.bankAccount || null,
        customBankAccount: d.customBankAccount || d.paymentDetails?.customBankAccount || '',
        isCreditBill: Boolean(d.isCreditBill || String(d.paymentStatus || '').toLowerCase() === 'on_account' || d.bankAccount === 'CREDIT_UNPAID'),
        slipUrl: d.slipUrl || d.slipImage || d.paymentSlipUrl || d.paymentDetails?.slipUrl || null,
        slipImage: d.slipImage || d.slipUrl || d.paymentSlipUrl || d.paymentDetails?.slipUrl || null,
        paymentSlipUrl: d.paymentSlipUrl || d.slipUrl || d.slipImage || d.paymentDetails?.slipUrl || null,
        fulfillmentType: d.fulfillmentType || (d.shippingMethod === 'standard' ? 'Delivery' : 'StorePickup'),
        shippingMethod: d.shippingMethod || '',
        courier: d.courier || '',
        trackingNumber: d.trackingNumber || d.trackingNo || d.shippingTracking || '',
        shippingFee: Number(d.shippingFee || d.shippingCost || 0),
        netTotal: Number(d.netTotal || d.totals?.netTotal || 0),
        earnedPoints: Number(d.earnedPoints || 0),
        pointsAwarded: Boolean(d.pointsAwarded),
        walletUsed: Number(d.walletUsed || d.walletUsedAmount || d.summary?.walletUsed || 0),
        walletUsedAmount: Number(d.walletUsedAmount || d.walletUsed || d.summary?.walletUsed || 0),
        createdAt: createdTime,
        customer: d.customer ? {
          uid: d.customer.uid || d.customerUid || '',
          name: d.customer.name || d.customer.displayName || d.customer.storeName || d.customer.accountName || '',
          displayName: d.customer.displayName || d.customer.name || '',
          storeName: d.customer.storeName || '',
          accountName: d.customer.accountName || '',
          phone: d.customer.phone || '',
          role: d.customer.role || '',
          tier: d.customer.tier || ''
        } : null,
        customerInfo: d.customerInfo || null,
        walkInName: d.walkInName || '',
        walkInPhone: d.walkInPhone || '',
        staffNickname: d.staffNickname || '',
        createdBy: d.createdBy || '',
        items,
        itemSkus: Array.isArray(d.itemSkus) ? d.itemSkus : items.map(i => i.sku).filter(Boolean),
        refundsAndClaims: d.refundsAndClaims || [],
        claims: d.claims || [],
        returns: d.returns || [],
        afterSales: d.afterSales || [],
        taxInvoice: d.taxInvoice || d.taxData || null,
        taxData: d.taxData || d.taxInvoice || null,
        vatType: d.vatType || '',
        isTaxInvoice: Boolean(d.isTaxInvoice || d.taxInvoice || d.taxData || d.requestTaxInvoice || d.taxInvoiceRequested),
        taxInvoiceStatus: d.taxInvoiceStatus || (d.taxInvoiceUrl ? 'issued' : (d.taxInvoice || d.taxData ? 'pending' : null)),
        taxInvoiceNeedInfo: Boolean(d.taxInvoiceNeedInfo || d.taxInvoiceStatus === 'need_customer_info'),
        taxInvoiceUrl: d.taxInvoiceUrl || null,
        hasPendingClaim: !!d.hasPendingClaim,
        hasPendingReturn: !!d.hasPendingReturn,
        hasPendingTax: Boolean(d.hasPendingTax || d.taxInvoice || d.taxData || d.isTaxInvoice),
        isWebOrder: Boolean(d.isWebOrder || d.channel === 'storefront' || d.source === 'storefront'),
        channel: d.channel || (d.isWebOrder ? 'storefront' : 'pos'),
        source: d.source || (d.isWebOrder ? 'storefront' : 'pos')
      };
    });

    const version = Date.now();
    const catalogPayload = {
      version,
      updatedAt: serverTimestamp(),
      count: bundledOrders.length,
      orders: bundledOrders
    };

    // Write the single aggregated document
    const catalogRef = doc(db, getCollectionPath('catalogs'), 'recent_orders');
    await setDoc(catalogRef, catalogPayload);

    // Overwrite local cache immediately
    writeCachedOrders(bundledOrders, { version, updatedAt: version });

    console.log(`[✓] Successfully bundled ${bundledOrders.length} orders into catalogs/recent_orders (Version: ${version})`);
    lastSyncTimestamp = Date.now();
    return { success: true, count: bundledOrders.length, version };
  } catch (err) {
    console.error("❌ Error in syncRecentOrdersCatalog:", err);
    throw err;
  } finally {
    inFlightSyncPromise = null;
  }
  })();

  return inFlightSyncPromise;
};

export const orderSyncService = {
  syncRecentOrders: syncRecentOrdersCatalog,
  syncRecentOrdersCatalog
};

export default orderSyncService;
