import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  startAfter,
  deleteField
} from 'firebase/firestore';
import { db } from './config';
import { getCollectionPath } from 'dh-shared/src/firebase/pathUtils';

const IDB_NAME = 'dh_orders_search_index_v1';
const IDB_VERSION = 1;
const STORE_MONTHS = 'months';
const STORE_META = 'meta';

const MANIFEST_DOC_ID = 'orders_search_manifest';
const MONTH_DOC_PREFIX = 'orders_search_index_';
const MANIFEST_CHECK_TTL_MS = 2 * 60 * 1000; // Check manifest at most once every 2 minutes
const INDEX_SCHEMA_VERSION = 2;

// Tier 1: In-Memory Cache (0 Reads)
let inMemoryOrdersMap = new Map(); // docId -> compactOrder
let inMemoryLoaded = false;
let lastManifestCheckMs = 0;
let inFlightHydratePromise = null;
let inFlightRebuildPromise = null;

/**
 * Normalize Firestore Timestamp / Date / number / string to epoch milliseconds.
 */
export function extractOrderTimestampMs(order) {
  const raw = order?.createdAt || order?.orderDate || order?.date || order?.timestamp;
  if (!raw) return Date.now();
  if (typeof raw === 'number' && !Number.isNaN(raw)) return raw;
  if (typeof raw?.toMillis === 'function') return raw.toMillis();
  if (typeof raw?.toDate === 'function') return raw.toDate().getTime();
  if (typeof raw?.seconds === 'number') return raw.seconds * 1000;
  const parsed = new Date(raw).getTime();
  return Number.isNaN(parsed) ? Date.now() : parsed;
}

/**
 * Format epoch ms to YYYY-MM month key (local/Bangkok timezone safe).
 */
export function getOrderMonthKey(orderOrMs) {
  const ms = typeof orderOrMs === 'number' ? orderOrMs : extractOrderTimestampMs(orderOrMs);
  const d = new Date(ms);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

/**
 * Extract canonical YYYY-MM-DD receiptDate from order.receiptDate or order.date.
 */
export function extractOrderReceiptDateIso(order) {
  const raw = typeof (order?.receiptDate || order?.date) === 'string'
    ? String(order.receiptDate || order.date).trim()
    : '';
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : null;
}

/**
 * Build searchable date tokens (YYYY-MM-DD, DD/MM/YYYY, DD/MM/BBBB) for 0-read local search.
 */
export function formatReceiptDateSearchTokens(isoDate) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '';
  const [yyyy, mm, dd] = isoDate.split('-');
  const beYear = String(Number(yyyy) + 543);
  return `${isoDate} ${dd}/${mm}/${yyyy} ${dd}/${mm}/${beYear}`;
}

/**
 * Compress a full order document into a lightweight searchable record (~350-450 bytes).
 * Preserves all fields needed for ReceiptListView table rendering & full-text search.
 */
export function buildCompactOrderRecord(order, docIdFallback = '') {
  if (!order || typeof order !== 'object') return null;
  const id = String(order.id || docIdFallback || order.orderId || '');
  if (!id) return null;

  const createdMs = extractOrderTimestampMs(order);
  const items = Array.isArray(order.items) ? order.items : [];
  const itemSkus = Array.isArray(order.itemSkus) && order.itemSkus.length > 0
    ? order.itemSkus.map((s) => String(s || '').trim()).filter(Boolean)
    : items.map((i) => String(i?.sku || i?.productCode || i?.code || '').trim()).filter(Boolean);

  // Compact searchable string for item names/models/SNs (capped to keep doc small)
  const itemKeywords = items
    .map((i) =>
      [i?.sku || i?.productCode || i?.code, i?.name || i?.productName || i?.title, i?.model, i?.sn || i?.serialNumber]
        .filter(Boolean)
        .join(' ')
    )
    .join(' | ')
    .slice(0, 260);

  const rawOrderId = String(order.orderId || id);
  const normalizedOrderId = rawOrderId.replace(/^DH-TEMP-\d{6}-\d{6}-(\d{4})$/, 'DH-TEMP-$1');

  const cust = order.customer || {};
  const customerName =
    cust.storeName ||
    cust.accountName ||
    cust.displayName ||
    cust.name ||
    [cust.firstName, cust.lastName].filter(Boolean).join(' ') ||
    order.customerInfo?.fullName ||
    order.walkInName ||
    '';
  const customerPhone = cust.phone || order.customerInfo?.phone || order.walkInPhone || '';

  const receiptDate = extractOrderReceiptDateIso(order);

  return {
    id,
    orderId: normalizedOrderId,
    draftOrderId: order.draftOrderId || order.originalDraftId || null,
    createdAt: createdMs,
    ...(receiptDate ? { receiptDate } : {}),
    orderStatus: order.orderStatus || order.status || 'pending',
    status: order.status || order.orderStatus || 'pending',
    paymentStatus: order.paymentStatus || 'unpaid',
    paymentMethod: order.paymentMethod || order.paymentType || '',
    bankAccount: order.bankAccount || order.paymentDetails?.bankAccount || '',
    customBankAccount: order.customBankAccount || order.paymentDetails?.customBankAccount || '',
    isCreditBill: Boolean(
      order.isCreditBill ||
      String(order.paymentStatus || '').toLowerCase() === 'on_account' ||
      order.bankAccount === 'CREDIT_UNPAID'
    ),
    fulfillmentType: order.fulfillmentType || (order.shippingMethod === 'standard' ? 'Delivery' : 'StorePickup'),
    shippingMethod: order.shippingMethod || '',
    courier: order.courier || '',
    trackingNumber: order.trackingNumber || order.trackingNo || order.shippingTracking || '',
    netTotal: Number(order.netTotal ?? order.finalTotal ?? order.totals?.netTotal ?? order.summary?.finalTotal ?? 0),
    customer: customerName || customerPhone || cust.uid
      ? {
          uid: cust.uid || order.customerUid || '',
          accountName: cust.accountName || customerName,
          name: customerName,
          phone: customerPhone
        }
      : null,
    walkInName: order.walkInName || '',
    walkInPhone: order.walkInPhone || '',
    staffNickname: order.staffNickname || '',
    createdBy: order.createdBy || '',
    vatType: order.vatType || order.summary?.vatType || '',
    vatAmount: Number(order.vatAmount || order.totals?.vatAmount || order.summary?.vatAmount || 0),
    isTaxInvoice: Boolean(
      order.isTaxInvoice ||
      order.taxInvoice ||
      order.taxData ||
      order.requestTaxInvoice ||
      order.taxInvoiceRequested ||
      order.taxInvoiceNeeded ||
      order.hasPendingTax ||
      order.isTaxRequested ||
      order.customer?.isTaxRequested ||
      order.taxInvoiceNeedInfo ||
      order.taxInvoiceUrl ||
      ['pending', 'issued', 'need_customer_info'].includes(String(order.taxInvoiceStatus || '').toLowerCase()) ||
      ['include', 'exclude', 'included', 'excluded', 'รวม vat', 'แยก vat'].includes(
        String(order.vatType || order.summary?.vatType || '').trim().toLowerCase()
      ) ||
      Number(order.vatAmount || order.totals?.vatAmount || order.summary?.vatAmount || 0) > 0
    ),
    taxId: order.taxInvoiceInfo?.taxId || order.taxId || order.companyTaxId || '',
    companyName: order.taxInvoiceInfo?.companyName || '',
    billNote: String(order.billNote || order.notes || order.remark || order.memo || '').slice(0, 120),
    isWebOrder: Boolean(
      order.isWebOrder ||
      ['storefront', 'web'].includes(String(order.channel || '').toLowerCase()) ||
      ['storefront', 'web'].includes(String(order.source || '').toLowerCase()) ||
      order.actorName === 'ลูกค้าหน้าเว็บ'
    ),
    channel: order.channel || (order.isWebOrder ? 'storefront' : 'pos'),
    itemSkus: Array.from(new Set(itemSkus)).slice(0, 30),
    itemKeywords,
    _isSearchIndexStub: true
  };
}

/**
 * Normalize a compact record so createdAt supports .toDate() / .seconds for UI compatibility.
 */
function hydrateStubForUi(record) {
  if (!record) return record;
  const ms = typeof record.createdAt === 'number' ? record.createdAt : extractOrderTimestampMs(record);
  return {
    ...record,
    createdAt: {
      toDate: () => new Date(ms),
      toMillis: () => ms,
      seconds: Math.floor(ms / 1000),
      nanoseconds: 0
    },
    _createdAtMs: ms,
    _isSearchIndexStub: true
  };
}

// ============================================================================
// IndexedDB Helpers (Tier 2 Persistent Cache)
// ============================================================================

function openIndexDb() {
  if (typeof window === 'undefined' || !window.indexedDB) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const database = req.result;
        if (!database.objectStoreNames.contains(STORE_MONTHS)) {
          database.createObjectStore(STORE_MONTHS, { keyPath: 'monthKey' });
        }
        if (!database.objectStoreNames.contains(STORE_META)) {
          database.createObjectStore(STORE_META, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGetAllMonths() {
  const database = await openIndexDb();
  if (!database) return [];
  return new Promise((resolve) => {
    try {
      const tx = database.transaction(STORE_MONTHS, 'readonly');
      const store = tx.objectStore(STORE_MONTHS);
      const req = store.getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

async function idbPutMonth(monthKey, updatedAt, ordersObj) {
  const database = await openIndexDb();
  if (!database) return;
  return new Promise((resolve) => {
    try {
      const tx = database.transaction(STORE_MONTHS, 'readwrite');
      tx.objectStore(STORE_MONTHS).put({
        monthKey,
        updatedAt: Number(updatedAt || Date.now()),
        orders: ordersObj || {}
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function idbPutMeta(key, value) {
  const database = await openIndexDb();
  if (!database) return;
  return new Promise((resolve) => {
    try {
      const tx = database.transaction(STORE_META, 'readwrite');
      tx.objectStore(STORE_META).put({ key, value });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function mergeOrdersMapFromMonths(monthRows) {
  const nextMap = new Map();
  for (const row of monthRows) {
    const ordersObj = row?.orders || {};
    for (const [docId, rec] of Object.entries(ordersObj)) {
      if (!rec) continue;
      const stat = String(rec.orderStatus || rec.status || '').toLowerCase();
      if (stat === 'superseded') continue;
      nextMap.set(docId, rec);
    }
  }
  inMemoryOrdersMap = nextMap;
  inMemoryLoaded = true;
}

// ============================================================================
// Public API: Hydrate, Search, Upsert, Remove, Rebuild
// ============================================================================

/**
 * Hydrate the full order search index into Memory + IndexedDB.
 * - Cold Start: 1 manifest read + N monthly chunk reads (e.g. 12 reads for 1 year).
 * - Warm Cache: 0 reads within 2-minute TTL, or 1 manifest read + only changed months (usually 0-1 read).
 * - If manifest doesn't exist yet on Firestore, triggers a one-time background backfill.
 */
export async function hydrateOrderSearchIndex({ forceCheck = false } = {}) {
  const now = Date.now();

  if (inMemoryLoaded && !forceCheck && now - lastManifestCheckMs < MANIFEST_CHECK_TTL_MS) {
    return { count: inMemoryOrdersMap.size, fromCache: true };
  }

  if (inFlightHydratePromise) {
    return inFlightHydratePromise;
  }

  inFlightHydratePromise = (async () => {
    try {
      // 1. Load existing local IndexedDB cache immediately into memory (0 Reads)
      const localMonths = await idbGetAllMonths();
      if (localMonths.length > 0 && !inMemoryLoaded) {
        mergeOrdersMapFromMonths(localMonths);
      }

      const localByMonth = new Map(localMonths.map((m) => [m.monthKey, m]));

      // 2. Fetch manifest (1 Read)
      const manifestRef = doc(db, getCollectionPath('catalogs'), MANIFEST_DOC_ID);
      const manifestSnap = await getDoc(manifestRef);
      lastManifestCheckMs = Date.now();

      if (!manifestSnap.exists() || Number(manifestSnap.data()?.version || 0) < INDEX_SCHEMA_VERSION) {
        // First-time bootstrap or schema upgrade: rebuild monthly index chunks from orders collection
        const rebuilt = await rebuildOrderSearchIndex();
        return { count: rebuilt.count, bootstrapped: true };
      }

      const manifest = manifestSnap.data() || {};
      const remoteMonths = manifest.months || {};
      const monthsToFetch = [];

      for (const [monthKey, meta] of Object.entries(remoteMonths)) {
        const local = localByMonth.get(monthKey);
        const remoteUpdatedAt = Number(meta?.updatedAt || 0);
        if (!local || Number(local.updatedAt || 0) < remoteUpdatedAt) {
          monthsToFetch.push({ monthKey, updatedAt: remoteUpdatedAt });
        }
      }

      // 3. Fetch only missing or outdated monthly chunks
      if (monthsToFetch.length > 0) {
        const fetched = await Promise.all(
          monthsToFetch.map(async ({ monthKey, updatedAt }) => {
            try {
              const chunkRef = doc(db, getCollectionPath('catalogs'), `${MONTH_DOC_PREFIX}${monthKey}`);
              const chunkSnap = await getDoc(chunkRef);
              const chunkData = chunkSnap.exists() ? chunkSnap.data() : {};
              const ordersObj = chunkData?.orders || {};
              const finalUpdatedAt = Number(chunkData?.updatedAt || updatedAt || Date.now());
              await idbPutMonth(monthKey, finalUpdatedAt, ordersObj);
              return { monthKey, updatedAt: finalUpdatedAt, orders: ordersObj };
            } catch (err) {
              console.warn(`[orderSearchIndex] Failed to fetch chunk ${monthKey}:`, err);
              return null;
            }
          })
        );

        for (const item of fetched) {
          if (item) localByMonth.set(item.monthKey, item);
        }
      }

      await idbPutMeta('manifest', { updatedAt: manifest.updatedAt || Date.now(), totalOrders: manifest.totalOrders || 0 });
      mergeOrdersMapFromMonths(Array.from(localByMonth.values()));

      return {
        count: inMemoryOrdersMap.size,
        fetchedChunks: monthsToFetch.length,
        fromCache: monthsToFetch.length === 0
      };
    } catch (err) {
      console.warn('[orderSearchIndex] hydrate error:', err);
      return { count: inMemoryOrdersMap.size, error: err?.message || 'hydrate_failed' };
    } finally {
      inFlightHydratePromise = null;
    }
  })();

  return inFlightHydratePromise;
}

/**
 * Search across ALL orders stored in the local search index (0 Firestore Reads).
 * Supports partial matching on orderId, customer name/phone, Walk-in, SKU, item name/model/SN,
 * tracking number, tax ID/company, staff nickname, and bill notes.
 */
export function searchOrdersInLocalIndex(rawQuery, maxResults = 200) {
  const q = String(rawQuery || '').trim().toLowerCase();
  if (q.length < 2 || inMemoryOrdersMap.size === 0) return [];

  const tokens = q.split(/\s+/).filter(Boolean);
  const matches = [];

  for (const rec of inMemoryOrdersMap.values()) {
    const stat = String(rec.orderStatus || rec.status || '').toLowerCase();
    if (stat === 'superseded') continue;

    const haystack = [
      rec.orderId,
      rec.draftOrderId,
      rec.customer?.accountName,
      rec.customer?.name,
      rec.customer?.phone,
      rec.walkInName,
      rec.walkInPhone,
      rec.staffNickname,
      rec.createdBy,
      rec.trackingNumber,
      rec.taxId,
      rec.companyName,
      rec.billNote,
      rec.paymentMethod,
      formatReceiptDateSearchTokens(rec.receiptDate),
      Array.isArray(rec.itemSkus) ? rec.itemSkus.join(' ') : '',
      rec.itemKeywords
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    const allTokensMatch = tokens.every((t) => haystack.includes(t));
    if (allTokensMatch) {
      matches.push(hydrateStubForUi(rec));
    }
  }

  matches.sort((a, b) => (b._createdAtMs || 0) - (a._createdAtMs || 0));
  return matches.slice(0, maxResults);
}

/**
 * Return the newest `maxResults` orders from the in-memory Search Index (0 Firestore Reads).
 * Each returned item is hydrated via `hydrateStubForUi` (`_isSearchIndexStub: true`).
 */
export function getRecentOrdersFromLocalIndex(maxResults = 200) {
  if (inMemoryOrdersMap.size === 0) return [];
  const rows = [];
  for (const rec of inMemoryOrdersMap.values()) {
    const stat = String(rec.orderStatus || rec.status || '').toLowerCase();
    if (stat === 'superseded') continue;
    rows.push(hydrateStubForUi(rec));
  }
  rows.sort((a, b) => (b._createdAtMs || 0) - (a._createdAtMs || 0));
  return rows.slice(0, maxResults);
}

/**
 * Return orders from the in-memory Search Index whose effective receiptDate (or createdAt fallback)
 * falls within [startIso, endIso] (YYYY-MM-DD, 0 Firestore Reads).
 */
export function getOrdersByReceiptDateRangeFromLocalIndex(startIso = '', endIso = '') {
  if (inMemoryOrdersMap.size === 0 || (!startIso && !endIso)) return [];
  const rows = [];
  for (const rec of inMemoryOrdersMap.values()) {
    const stat = String(rec.orderStatus || rec.status || '').toLowerCase();
    if (stat === 'superseded') continue;
    let effectiveIso = extractOrderReceiptDateIso(rec);
    if (!effectiveIso) {
      const ms = typeof rec.createdAt === 'number' ? rec.createdAt : extractOrderTimestampMs(rec);
      const d = new Date(ms);
      effectiveIso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }
    if (startIso && effectiveIso < startIso) continue;
    if (endIso && effectiveIso > endIso) continue;
    rows.push(hydrateStubForUi(rec));
  }
  rows.sort((a, b) => (b._createdAtMs || 0) - (a._createdAtMs || 0));
  return rows;
}

/**
 * Upsert a single order into its monthly chunk + manifest (2 Writes, 0 Reads)
 * and update local Memory + IndexedDB immediately.
 */
export async function upsertOrderInSearchIndex(order, docIdFallback = '') {
  try {
    const compact = buildCompactOrderRecord(order, docIdFallback);
    if (!compact) return;

    const stat = String(compact.orderStatus || compact.status || '').toLowerCase();
    if (stat === 'superseded') {
      await removeOrderFromSearchIndex(compact.id, compact.createdAt);
      return;
    }

    const monthKey = getOrderMonthKey(compact.createdAt);
    const now = Date.now();

    // 1. Update local memory immediately
    inMemoryOrdersMap.set(compact.id, compact);

    // 2. Update local IndexedDB month entry
    const localMonths = await idbGetAllMonths();
    const existingMonth = localMonths.find((m) => m.monthKey === monthKey);
    const nextOrdersObj = { ...(existingMonth?.orders || {}), [compact.id]: compact };
    await idbPutMonth(monthKey, now, nextOrdersObj);

    // 3. Merge-write into Firestore monthly chunk & manifest (0 Reads, 2 Writes)
    const chunkRef = doc(db, getCollectionPath('catalogs'), `${MONTH_DOC_PREFIX}${monthKey}`);
    const manifestRef = doc(db, getCollectionPath('catalogs'), MANIFEST_DOC_ID);

    await Promise.all([
      setDoc(
        chunkRef,
        {
          monthKey,
          updatedAt: now,
          orders: { [compact.id]: compact }
        },
        { merge: true }
      ),
      setDoc(
        manifestRef,
        {
          version: INDEX_SCHEMA_VERSION,
          updatedAt: now,
          months: {
            [monthKey]: { updatedAt: now }
          }
        },
        { merge: true }
      )
    ]);
  } catch (err) {
    console.warn('[orderSearchIndex] upsertOrderInSearchIndex warning:', err);
  }
}

/**
 * Remove a deleted/superseded order from its monthly chunk + local cache.
 */
export async function removeOrderFromSearchIndex(docId, createdAtOrMs = null) {
  try {
    if (!docId) return;
    const existing = inMemoryOrdersMap.get(docId);
    const ms = createdAtOrMs
      ? (typeof createdAtOrMs === 'number' ? createdAtOrMs : extractOrderTimestampMs({ createdAt: createdAtOrMs }))
      : existing?.createdAt;

    inMemoryOrdersMap.delete(docId);

    if (!ms) return;
    const monthKey = getOrderMonthKey(ms);
    const now = Date.now();

    const localMonths = await idbGetAllMonths();
    const existingMonth = localMonths.find((m) => m.monthKey === monthKey);
    if (existingMonth?.orders && existingMonth.orders[docId]) {
      const nextOrdersObj = { ...existingMonth.orders };
      delete nextOrdersObj[docId];
      await idbPutMonth(monthKey, now, nextOrdersObj);
    }

    const chunkRef = doc(db, getCollectionPath('catalogs'), `${MONTH_DOC_PREFIX}${monthKey}`);
    const manifestRef = doc(db, getCollectionPath('catalogs'), MANIFEST_DOC_ID);

    await Promise.all([
      setDoc(
        chunkRef,
        {
          updatedAt: now,
          orders: { [docId]: deleteField() }
        },
        { merge: true }
      ),
      setDoc(
        manifestRef,
        {
          updatedAt: now,
          months: {
            [monthKey]: { updatedAt: now }
          }
        },
        { merge: true }
      )
    ]);
  } catch (err) {
    console.warn('[orderSearchIndex] removeOrderFromSearchIndex warning:', err);
  }
}

/**
 * One-time bootstrap / manual rebuild: scans `orders` in paginated batches of 500
 * and writes monthly chunks `catalogs/orders_search_index_YYYY-MM` + `catalogs/orders_search_manifest`.
 */
export async function rebuildOrderSearchIndex() {
  if (inFlightRebuildPromise) return inFlightRebuildPromise;

  inFlightRebuildPromise = (async () => {
    try {
      const ordersCol = collection(db, getCollectionPath('orders'));
      const buckets = new Map(); // monthKey -> { [docId]: compact }
      let lastDoc = null;
      let totalOrders = 0;
      const BATCH_SIZE = 500;

      while (true) {
        const qArgs = [ordersCol, orderBy('createdAt', 'desc')];
        if (lastDoc) qArgs.push(startAfter(lastDoc));
        qArgs.push(limit(BATCH_SIZE));

        const snap = await getDocs(query(...qArgs));
        if (snap.empty) break;

        for (const d of snap.docs) {
          const data = d.data();
          const stat = String(data.orderStatus || data.status || '').toLowerCase();
          if (stat === 'superseded') continue;

          const compact = buildCompactOrderRecord({ ...data, id: d.id }, d.id);
          if (!compact) continue;

          const monthKey = getOrderMonthKey(compact.createdAt);
          if (!buckets.has(monthKey)) buckets.set(monthKey, {});
          buckets.get(monthKey)[d.id] = compact;
          totalOrders += 1;
        }

        if (snap.docs.length < BATCH_SIZE) break;
        lastDoc = snap.docs[snap.docs.length - 1];
      }

      const now = Date.now();
      const monthsMeta = {};
      const monthRowsForMemory = [];

      for (const [monthKey, ordersObj] of buckets.entries()) {
        const count = Object.keys(ordersObj).length;
        monthsMeta[monthKey] = { updatedAt: now, count };
        monthRowsForMemory.push({ monthKey, updatedAt: now, orders: ordersObj });

        const chunkRef = doc(db, getCollectionPath('catalogs'), `${MONTH_DOC_PREFIX}${monthKey}`);
        await setDoc(chunkRef, { monthKey, updatedAt: now, count, orders: ordersObj });
        await idbPutMonth(monthKey, now, ordersObj);
      }

      const manifestRef = doc(db, getCollectionPath('catalogs'), MANIFEST_DOC_ID);
      await setDoc(manifestRef, {
        version: INDEX_SCHEMA_VERSION,
        updatedAt: now,
        totalOrders,
        months: monthsMeta
      });
      await idbPutMeta('manifest', { updatedAt: now, totalOrders });

      mergeOrdersMapFromMonths(monthRowsForMemory);
      lastManifestCheckMs = now;

      return { success: true, count: totalOrders, months: buckets.size };
    } catch (err) {
      console.error('[orderSearchIndex] rebuildOrderSearchIndex error:', err);
      return { success: false, count: 0, error: err?.message || 'rebuild_failed' };
    } finally {
      inFlightRebuildPromise = null;
    }
  })();

  return inFlightRebuildPromise;
}

/**
 * Fetch a single full order document by ID (1 Read) when user opens a search-index stub.
 */
export async function fetchFullOrderById(docId) {
  if (!docId) return null;
  try {
    const snap = await getDoc(doc(db, getCollectionPath('orders'), String(docId)));
    if (!snap.exists()) return null;
    const data = snap.data();
    delete data.id;
    return { ...data, id: snap.id };
  } catch (err) {
    console.warn('[orderSearchIndex] fetchFullOrderById error:', err);
    return null;
  }
}

export function getOrderSearchIndexCount() {
  return inMemoryOrdersMap.size;
}
