import {
  doc,
  getDoc,
  setDoc,
  collection,
  query,
  where,
  limit,
  getDocs,
  runTransaction,
  serverTimestamp,
  Timestamp
} from 'firebase/firestore';
import { db } from '../../../firebase/config';
import { getCollectionPath } from 'dh-shared/src/firebase/pathUtils';
import { normalizePhone } from './customerMatchService';
import { patchCachedCustomerLocally } from './customerCacheService';

export const CUSTOMER_ACTIVE_META_KEY = 'dh_customers_active_meta_v1';
export const CUSTOMER_ACTIVE_30D_KEY = 'dh_customers_active_30d_v1';

// 💎 Tier 1: In-Memory Stats Cache
let activeCatalogMemoryCache = null;
const pageStatsMemoryCache = new Map();
const STATS_CACHE_TTL_MS = 5 * 60 * 1000;
const ACTIVE_30D_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;
const ACTIVE_30D_STALE_MS = 12 * 60 * 60 * 1000; // Auto-heal if server snapshot > 12h old
let inFlightRecomputePromise = null;

const roundCurrency = (val) => Math.round(Number(val || 0) * 100) / 100;

export const resolveOrderNetTotal = (orderData) => {
  if (!orderData) return 0;
  const raw =
    orderData.netTotal ??
    orderData.totals?.netTotal ??
    orderData.summary?.finalTotal ??
    orderData.finalTotal ??
    orderData.grandTotal ??
    orderData.total ??
    orderData.totalAmount ??
    0;
  const num = Number(raw);
  return Number.isFinite(num) && num > 0 ? roundCurrency(num) : 0;
};

export const clearCustomerStatsCache = (uid = null) => {
  if (uid) {
    pageStatsMemoryCache.delete(uid);
    if (activeCatalogMemoryCache?.customers?.[uid]) {
      delete activeCatalogMemoryCache.customers[uid];
    }
  } else {
    pageStatsMemoryCache.clear();
    activeCatalogMemoryCache = null;
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.removeItem(CUSTOMER_ACTIVE_META_KEY);
        window.sessionStorage.removeItem(CUSTOMER_ACTIVE_30D_KEY);
      } catch (e) {}
    }
  }
};

/**
 * 🛠️ Parse any date/timestamp representation safely into epoch milliseconds.
 * Supports Firestore Timestamp (.toMillis(), .toDate()), seconds object, number, and date string.
 */
export const parseTimestamp = (val) => {
  if (!val || val === '-') return 0;
  if (typeof val?.toMillis === 'function') return val.toMillis();
  if (typeof val?.toDate === 'function') return val.toDate().getTime();
  if (val.seconds) return val.seconds * 1000;
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  const parsed = new Date(val).getTime();
  return isNaN(parsed) ? 0 : parsed;
};

/**
 * 🛡️ Strict Paid Order Detection
 * Excludes cancelled, void, draft, pending, unpaid, on_account, superseded, or rejected orders.
 * Accurately detects completed / paid transactions across both `orderStatus` and `status`.
 */
export const isOrderPaid = (orderData) => {
  if (!orderData) return false;
  const statusLower = String(orderData.status || '').toLowerCase().trim();
  const orderStatusLower = String(orderData.orderStatus || '').toLowerCase().trim();
  const effectiveStatus = orderStatusLower || statusLower;
  const paymentStatusLower = String(orderData.paymentStatus || '').toLowerCase().trim();

  const excludedStatuses = [
    'cancelled', 'void', 'deleted', 'draft', 'rejected', 'superseded', 'ยกเลิก',
    'pending', 'on_account', 'waiting_payment', 'waiting_verification', 'รอชำระ', 'รอตรวจสอบ'
  ];
  const excludedPayStatuses = [
    'unpaid', 'failed', 'pending', 'draft', 'on_account',
    'waiting_payment', 'waiting_verification', 'รอชำระ', 'รอตรวจสอบ', 'ยกเลิก', 'cancelled'
  ];

  // 1. Explicitly cancelled, void, draft, deleted, rejected, superseded, on_account, or unpaid
  if (excludedStatuses.includes(statusLower) || excludedStatuses.includes(orderStatusLower)) return false;
  if (excludedPayStatuses.includes(paymentStatusLower)) return false;

  // 2. Explicitly paid flags
  if (orderData.isPaid === true) return true;
  if (['paid', 'completed', 'verified', 'success', 'ชำระแล้ว'].includes(paymentStatusLower)) return true;
  if (['paid', 'completed', 'success', 'approved', 'delivered', 'shipped', 'ปกติ', 'อนุมัติแล้ว'].includes(effectiveStatus)) return true;

  return false;
};

const hydrateLocalActive30dCache = (serverData, customersMap, serverVersion) => {
  activeCatalogMemoryCache = {
    ...(serverData || {}),
    version: serverVersion,
    customers: customersMap
  };

  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.setItem(CUSTOMER_ACTIVE_META_KEY, JSON.stringify({
        version: serverVersion,
        updatedAt: parseTimestamp(serverData?.updatedAt) || Date.now(),
        activeCount: serverData?.activeCount ?? Object.keys(customersMap).length
      }));
      window.sessionStorage.setItem(CUSTOMER_ACTIVE_30D_KEY, JSON.stringify(customersMap));
    } catch (storageErr) {
      console.warn("⚠️ [customerOrderStatsService] SessionStorage write warning:", storageErr.message);
    }
  }

  pageStatsMemoryCache.clear();
  Object.entries(customersMap).forEach(([key, stats]) => {
    const statsObj = {
      lastOrderDate: Number(stats.lastOrderDate || 0),
      sales30Days: Number(stats.sales30Days || 0),
      orderCount30Days: Number(stats.orderCount30Days || 0)
    };
    pageStatsMemoryCache.set(key, { timestamp: Date.now(), data: statsObj });
    if (stats.uid) pageStatsMemoryCache.set(stats.uid, { timestamp: Date.now(), data: statsObj });
    if (stats.accountId) pageStatsMemoryCache.set(String(stats.accountId).toUpperCase(), { timestamp: Date.now(), data: statsObj });
    if (stats.phone) {
      const norm = normalizePhone(stats.phone);
      if (norm) pageStatsMemoryCache.set(norm, { timestamp: Date.now(), data: statsObj });
    }
  });
};

/**
 * 🔄 Single Canonical Aggregator: Recompute `catalogs/customers_active_30d` from paid orders in the last 30 days.
 * Bounded to `createdAt >= now - 30d` (capped at limit 1000) and writes 1 pre-aggregated document shared by all terminals.
 */
export const recomputeActive30dCatalog = async () => {
  if (inFlightRecomputePromise) {
    return inFlightRecomputePromise;
  }

  inFlightRecomputePromise = (async () => {
    try {
      const now = Date.now();
      const cutoffMillis = now - ACTIVE_30D_WINDOW_MS;
      const ordersRef = collection(db, getCollectionPath('orders'));
      const q = query(
        ordersRef,
        where('createdAt', '>=', Timestamp.fromMillis(cutoffMillis)),
        limit(1000)
      );
      const snapshot = await getDocs(q);

      const customersMap = {};
      const phoneMap = {};
      const accountMap = {};

      snapshot.forEach((oDoc) => {
        const oData = oDoc.data() || {};
        if (!isOrderPaid(oData)) return;

        const orderTime = parseTimestamp(oData.createdAt);
        if (!orderTime || orderTime < cutoffMillis) return;

        const orderAmount = resolveOrderNetTotal(oData);

        const rawUid = oData.customer?.uid || oData.customerInfo?.uid || oData.customerUid || oData.customerId || oData.userId || null;
        const uid = rawUid && rawUid !== 'WALK-IN' ? String(rawUid).trim() : null;
        const rawAccountId = oData.customer?.accountId || oData.customerInfo?.accountId || oData.customer?.customerCode || null;
        const accountId = rawAccountId ? String(rawAccountId).trim().toUpperCase() : null;
        const rawPhone = oData.customer?.phone || oData.customerInfo?.phone || oData.customerPhone || oData.phone || oData.walkInPhone || null;
        const normPhone = rawPhone ? normalizePhone(rawPhone) : null;

        const primaryKey = uid || accountId || (normPhone && normPhone.length >= 9 ? normPhone : null);
        if (!primaryKey) return;

        if (!customersMap[primaryKey]) {
          customersMap[primaryKey] = {
            uid: uid || null,
            accountId: accountId || null,
            phone: normPhone && normPhone.length >= 9 ? normPhone : null,
            sales30Days: 0,
            orderCount30Days: 0,
            lastOrderDate: 0
          };
        }

        const entry = customersMap[primaryKey];
        entry.sales30Days = roundCurrency(entry.sales30Days + orderAmount);
        entry.orderCount30Days += 1;
        if (orderTime > entry.lastOrderDate) {
          entry.lastOrderDate = orderTime;
        }
        if (uid && !entry.uid) entry.uid = uid;
        if (accountId && !entry.accountId) entry.accountId = accountId;
        if (normPhone && normPhone.length >= 9 && !entry.phone) entry.phone = normPhone;

        if (accountId && !accountMap[accountId]) accountMap[accountId] = primaryKey;
        if (normPhone && normPhone.length >= 9 && !phoneMap[normPhone]) phoneMap[normPhone] = primaryKey;
      });

      const version = Date.now();
      const activeDocRef = doc(db, getCollectionPath('catalogs'), 'customers_active_30d');
      const payload = {
        version,
        updatedAt: serverTimestamp(),
        windowDays: 30,
        activeCount: Object.keys(customersMap).length,
        customers: customersMap,
        phoneMap,
        accountMap
      };

      await setDoc(activeDocRef, payload);

      hydrateLocalActive30dCache(
        { ...payload, updatedAt: version },
        customersMap,
        version
      );

      console.log(`✅ [30D Stats] Recomputed catalogs/customers_active_30d (${Object.keys(customersMap).length} active customers from ${snapshot.size} orders)`);
      return {
        hasChanges: true,
        customersMap,
        version
      };
    } catch (err) {
      console.error("Error recomputing active 30D customer stats:", err);
      return {
        hasChanges: false,
        customersMap: activeCatalogMemoryCache?.customers || {},
        version: Number(activeCatalogMemoryCache?.version || 0)
      };
    } finally {
      inFlightRecomputePromise = null;
    }
  })();

  return inFlightRecomputePromise;
};

/**
 * ⚡ Real-Time Incremental Delta Updater (1 Read + 1 Write)
 * Called non-blocking after billing mutations (Paid, Edit Paid, Revert/Cancel Paid)
 * so `/customers` reflects updated 30D PAID OUT immediately without rescanning `orders`.
 */
export const applyOrderDeltaToActive30d = async ({
  customerUid = null,
  accountId = null,
  phone = null,
  salesDelta = 0,
  countDelta = 0,
  orderTimestamp = Date.now()
} = {}) => {
  const cleanSalesDelta = roundCurrency(salesDelta);
  const cleanCountDelta = Number(countDelta || 0);
  if (cleanSalesDelta === 0 && cleanCountDelta === 0) {
    return { skipped: true, reason: 'NO_DELTA' };
  }

  const orderTs = parseTimestamp(orderTimestamp) || Date.now();
  if (Date.now() - orderTs > ACTIVE_30D_WINDOW_MS) {
    return { skipped: true, reason: 'OUTSIDE_30D_WINDOW' };
  }

  const uid = customerUid && customerUid !== 'WALK-IN' && customerUid !== 'Unknown' ? String(customerUid).trim() : null;
  const normAccount = accountId ? String(accountId).trim().toUpperCase() : null;
  const normPhone = phone ? normalizePhone(phone) : null;
  const primaryKey = uid || normAccount || (normPhone && normPhone.length >= 9 ? normPhone : null);
  if (!primaryKey) {
    return { skipped: true, reason: 'NO_CUSTOMER_KEY' };
  }

  try {
    const activeDocRef = doc(db, getCollectionPath('catalogs'), 'customers_active_30d');
    let needsFullRecompute = false;
    let updatedSnapshot = null;

    await runTransaction(db, async (transaction) => {
      const snap = await transaction.get(activeDocRef);
      if (!snap.exists()) {
        needsFullRecompute = true;
        return;
      }

      const data = snap.data() || {};
      const updatedAtMs = parseTimestamp(data.updatedAt) || Number(data.version || 0);
      if (!updatedAtMs || (Date.now() - updatedAtMs > ACTIVE_30D_STALE_MS)) {
        needsFullRecompute = true;
        return;
      }

      const customers = { ...(data.customers || {}) };
      const phoneMap = { ...(data.phoneMap || {}) };
      const accountMap = { ...(data.accountMap || {}) };

      // Resolve existing entry key if matched via accountMap or phoneMap
      let targetKey = primaryKey;
      if (!customers[targetKey]) {
        if (normAccount && accountMap[normAccount] && customers[accountMap[normAccount]]) {
          targetKey = accountMap[normAccount];
        } else if (normPhone && phoneMap[normPhone] && customers[phoneMap[normPhone]]) {
          targetKey = phoneMap[normPhone];
        }
      }

      const prev = customers[targetKey] || {
        uid: uid || null,
        accountId: normAccount || null,
        phone: normPhone && normPhone.length >= 9 ? normPhone : null,
        sales30Days: 0,
        orderCount30Days: 0,
        lastOrderDate: 0
      };

      const nextSales = Math.max(0, roundCurrency(Number(prev.sales30Days || 0) + cleanSalesDelta));
      const nextCount = Math.max(0, Number(prev.orderCount30Days || 0) + cleanCountDelta);
      const nextLastOrder = Math.max(Number(prev.lastOrderDate || 0), cleanCountDelta > 0 ? orderTs : 0);

      if (nextSales <= 0 && nextCount <= 0) {
        delete customers[targetKey];
      } else {
        customers[targetKey] = {
          ...prev,
          uid: prev.uid || uid || null,
          accountId: prev.accountId || normAccount || null,
          phone: prev.phone || (normPhone && normPhone.length >= 9 ? normPhone : null),
          sales30Days: nextSales,
          orderCount30Days: nextCount,
          lastOrderDate: nextLastOrder
        };
        if (normAccount) accountMap[normAccount] = targetKey;
        if (normPhone && normPhone.length >= 9) phoneMap[normPhone] = targetKey;
      }

      const version = Date.now();
      const nextPayload = {
        version,
        updatedAt: serverTimestamp(),
        windowDays: 30,
        activeCount: Object.keys(customers).length,
        customers,
        phoneMap,
        accountMap
      };

      transaction.set(activeDocRef, nextPayload);
      updatedSnapshot = {
        version,
        customers,
        phoneMap,
        accountMap,
        targetEntry: customers[targetKey] || { sales30Days: 0, orderCount30Days: 0, lastOrderDate: nextLastOrder }
      };
    });

    if (needsFullRecompute) {
      return await recomputeActive30dCatalog();
    }

    if (updatedSnapshot) {
      hydrateLocalActive30dCache(
        {
          version: updatedSnapshot.version,
          updatedAt: updatedSnapshot.version,
          activeCount: Object.keys(updatedSnapshot.customers).length,
          phoneMap: updatedSnapshot.phoneMap,
          accountMap: updatedSnapshot.accountMap
        },
        updatedSnapshot.customers,
        updatedSnapshot.version
      );

      if (uid) {
        patchCachedCustomerLocally({
          uid,
          id: uid,
          sales30Days: updatedSnapshot.targetEntry.sales30Days,
          orderCount30Days: updatedSnapshot.targetEntry.orderCount30Days,
          ...(updatedSnapshot.targetEntry.lastOrderDate > 0 ? { lastOrderDate: updatedSnapshot.targetEntry.lastOrderDate } : {})
        }).catch(() => {});
      }
    }

    return { success: true, updated: Boolean(updatedSnapshot) };
  } catch (err) {
    console.warn("⚠️ [30D Stats] Non-blocking delta sync warning:", err?.message || err);
    return { success: false, error: err?.message || String(err) };
  }
};

/**
 * ⚡ Fetch pre-aggregated 30-day active customer stats (Zero-Read Cache & Auto-Heal)
 * - Reads single pre-aggregated document `catalogs/customers_active_30d` (1 Read).
 * - If missing or stale (> 12h), or when `force === true` (manual refresh), recomputes from 30D paid orders.
 * - Returns `{ hasChanges, customersMap, version }`.
 */
export const fetchActiveCustomerStats = async (force = false) => {
  try {
    // Manual Refresh -> always recompute fresh 30D stats from orders
    if (force) {
      return await recomputeActive30dCatalog();
    }

    // 1. Read cached metadata from SessionStorage
    let localMeta = null;
    let localCustomers = null;
    if (typeof window !== 'undefined') {
      try {
        const metaStr = window.sessionStorage.getItem(CUSTOMER_ACTIVE_META_KEY);
        if (metaStr) localMeta = JSON.parse(metaStr);
        const dataStr = window.sessionStorage.getItem(CUSTOMER_ACTIVE_30D_KEY);
        if (dataStr) localCustomers = JSON.parse(dataStr);
      } catch (e) {}
    }

    // 1.5 Fast-path guard: if already checked and missing recently within TTL, skip redundant Firestore read
    if (activeCatalogMemoryCache?.missing && (Date.now() - (activeCatalogMemoryCache.checkedAt || 0) < STATS_CACHE_TTL_MS)) {
      return { hasChanges: false, customersMap: {}, version: 0 };
    }

    // 2. Fetch single pre-aggregated catalog document (1 Read)
    const activeDocRef = doc(db, getCollectionPath('catalogs'), 'customers_active_30d');
    const docSnap = await getDoc(activeDocRef);

    if (!docSnap || !docSnap.exists || !docSnap.exists()) {
      // Auto-Heal missing document
      return await recomputeActive30dCatalog();
    }

    const serverData = docSnap.data() || {};
    const serverUpdatedAt = parseTimestamp(serverData.updatedAt) || Number(serverData.version || 0);

    // 🛡️ Auto-Heal Staleness Guard: If server snapshot is older than 12 hours, recompute once for all terminals
    if (!serverUpdatedAt || (Date.now() - serverUpdatedAt > ACTIVE_30D_STALE_MS)) {
      return await recomputeActive30dCatalog();
    }

    const serverVersion = Number(serverData.version || 0);
    const customersMap = serverData.customers || serverData.items || {};

    const isSameVersion = localMeta && localMeta.version === serverVersion && localMeta.version > 0;

    // Fast-path: return cached map without re-processing sessionStorage
    if (isSameVersion && (activeCatalogMemoryCache || localCustomers)) {
      if (!activeCatalogMemoryCache) {
        activeCatalogMemoryCache = {
          ...serverData,
          customers: localCustomers || customersMap
        };
      }
      return {
        hasChanges: false,
        customersMap: activeCatalogMemoryCache.customers || localCustomers || customersMap,
        version: serverVersion
      };
    }

    // Version changed or cold fetch -> update In-Memory and SessionStorage
    hydrateLocalActive30dCache(serverData, customersMap, serverVersion);

    return {
      hasChanges: true,
      customersMap,
      version: serverVersion
    };
  } catch (err) {
    console.error("Error fetching active customer stats:", err);
    return {
      hasChanges: false,
      customersMap: activeCatalogMemoryCache?.customers || {},
      version: 0
    };
  }
};

/**
 * 🎯 Instant zero-read lookup against cached `customers_active_30d` map for current page.
 * Strictly 0 queries to `orders` collection.
 */
export const fetchOrderStatsForPage = async (pageCustomers) => {
  if (!pageCustomers || !Array.isArray(pageCustomers) || pageCustomers.length === 0) return {};

  const orderStatsMap = {};

  // Retrieve active stats map from in-memory cache or SessionStorage
  let activeMap = activeCatalogMemoryCache?.customers || null;
  const phoneMap = activeCatalogMemoryCache?.phoneMap || {};
  const accountMap = activeCatalogMemoryCache?.accountMap || {};

  if (!activeMap && typeof window !== 'undefined') {
    try {
      const dataStr = window.sessionStorage.getItem(CUSTOMER_ACTIVE_30D_KEY);
      if (dataStr) activeMap = JSON.parse(dataStr);
    } catch (e) {}
  }

  // 🛡️ Empty Guard: If activeMap is missing, empty, or uninitialized, do not overwrite page stats with zeroes!
  if (!activeMap || Object.keys(activeMap).length === 0) {
    return {};
  }

  // Build secondary lookup maps if phoneMap/accountMap not fully populated
  const byPhone = new Map(Object.entries(phoneMap));
  const byAccount = new Map(Object.entries(accountMap));
  if (activeMap) {
    Object.entries(activeMap).forEach(([key, stats]) => {
      if (stats.phone) {
        const norm = normalizePhone(stats.phone);
        if (norm && !byPhone.has(norm)) byPhone.set(norm, key);
      }
      if (stats.accountId) {
        const acc = String(stats.accountId).toUpperCase();
        if (!byAccount.has(acc)) byAccount.set(acc, key);
      }
    });
  }

  pageCustomers.forEach(cust => {
    const uid = cust.uid || cust.id;
    const accountId = cust.accountId ? String(cust.accountId).toUpperCase() : (cust.customerCode ? String(cust.customerCode).toUpperCase() : null);
    const rawPhone = cust.phone && cust.phone !== '-' ? cust.phone : (cust.phoneNumber && cust.phoneNumber !== '-' ? cust.phoneNumber : null);
    const normPhone = rawPhone ? normalizePhone(rawPhone) : null;

    let stats = null;
    if (activeMap) {
      if (uid && activeMap[uid]) {
        stats = activeMap[uid];
      } else if (cust.id && activeMap[cust.id]) {
        stats = activeMap[cust.id];
      } else if (accountId && (byAccount.has(accountId) && activeMap[byAccount.get(accountId)])) {
        stats = activeMap[byAccount.get(accountId)];
      } else if (normPhone && (byPhone.has(normPhone) && activeMap[byPhone.get(normPhone)])) {
        stats = activeMap[byPhone.get(normPhone)];
      }
    }

    // Fallback to pageStatsMemoryCache if available
    if (!stats) {
      if (uid && pageStatsMemoryCache.has(uid)) stats = pageStatsMemoryCache.get(uid).data;
      else if (cust.id && pageStatsMemoryCache.has(cust.id)) stats = pageStatsMemoryCache.get(cust.id).data;
      else if (accountId && pageStatsMemoryCache.has(accountId)) stats = pageStatsMemoryCache.get(accountId).data;
      else if (normPhone && pageStatsMemoryCache.has(normPhone)) stats = pageStatsMemoryCache.get(normPhone).data;
    }

    const fallbackLastOrder = parseTimestamp(
      cust.lastOrderDate ||
      cust.stats?.lastOrderDate ||
      cust.stats?.lastPurchaseDate ||
      cust.lastPurchaseDate || 0
    );

    const fallbackSales30 = Number(cust.sales30Days !== undefined ? cust.sales30Days : (cust.stats?.sales30Days || cust.stats?.monthlySales || 0));
    const fallbackCount30 = Number(cust.orderCount30Days !== undefined ? cust.orderCount30Days : (cust.stats?.orderCount30Days || 0));

    // Only update if stats were found in active catalog
    if (stats) {
      const resolvedStats = {
        lastOrderDate: Number(stats.lastOrderDate || fallbackLastOrder),
        sales30Days: stats.sales30Days !== undefined ? Number(stats.sales30Days) : (stats.sales30d !== undefined ? Number(stats.sales30d) : fallbackSales30),
        orderCount30Days: stats.orderCount30Days !== undefined ? Number(stats.orderCount30Days) : (stats.orderCount30d !== undefined ? Number(stats.orderCount30d) : fallbackCount30)
      };

      if (uid) orderStatsMap[uid] = resolvedStats;
      if (cust.id) orderStatsMap[cust.id] = resolvedStats;
    }
  });

  return orderStatsMap;
};
