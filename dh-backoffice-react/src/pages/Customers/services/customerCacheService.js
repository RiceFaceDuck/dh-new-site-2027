import { doc, getDoc, setDoc, getDocs, collection, query, where, orderBy, limit, Timestamp, runTransaction } from 'firebase/firestore';
import { db } from '../../../firebase/config.js';
import { getCollectionPath, safeJsonParse } from 'dh-shared';

export const CUSTOMER_CACHE_KEY = 'dh_customers_data_cache_v11';
export const CUSTOMER_LAST_SYNC_KEY = 'dh_customers_last_sync_v11';
export const CUSTOMER_CATALOG_VERSION_KEY = 'dh_customers_catalog_ver_v11';

export const STAFF_ROLES = [
  'พนักงานทั่วไป', 'ช่าง', 'พนักงานแพ็ค', 'บัญชี', 'แอดมิน', 'ผู้จัดการ', 'เจ้าของ',
  'Admin', 'Manager', 'Owner', 'manager', 'owner', 'admin', 'packer', 'staff'
];

/**
 * 📞 Normalize Thai phone numbers to standard 10-digit format
 */
export const normalizePhone = (phoneStr) => {
  if (!phoneStr) return '';
  let digits = String(phoneStr).replace(/\D/g, '');
  if (digits.startsWith('66') && digits.length === 11) {
    digits = '0' + digits.substring(2);
  }
  return digits;
};

/**
 * ⏱️ Robust timestamp parsing helper converting Timestamp, object, or string to epoch milliseconds
 */
export const parseTimestampNumber = (val) => {
  if (!val) return 0;
  let millis = 0;
  if (typeof val === 'number') {
    millis = isNaN(val) ? 0 : (val > 1e11 ? val : val * 1000);
  } else if (typeof val?.toMillis === 'function') {
    millis = val.toMillis();
  } else if (typeof val?.toDate === 'function') {
    millis = val.toDate().getTime();
  } else if (val.seconds) {
    millis = val.seconds * 1000;
  } else {
    const p = new Date(val).getTime();
    millis = isNaN(p) ? 0 : p;
  }

  // 🛡️ Sanity Date Guard: Ignore invalid timestamps, negative times, or dates far in the future (> tomorrow)
  const maxReasonableTime = Date.now() + 86400000;
  if (millis <= 0 || millis > maxReasonableTime) {
    return 0;
  }
  return millis;
};

/**
 * 🛡️ Customer Order Matching Helper
 */
export const isCustomerMatch = (orderData, orderId, customer) => {
  if (!orderData || !customer) return false;

  const targetIds = [
    customer.id,
    customer.uid,
    customer.accountId,
    customer.customerCode
  ].filter(Boolean);

  const custEmail = customer.email ? String(customer.email).trim().toLowerCase() : null;
  const custPhone = normalizePhone(customer.phone || customer.phoneNumber || customer.contactPhone);

  const orderCust = orderData.customer || {};
  const orderCustInfo = orderData.customerInfo || {};

  const orderUid = orderCust.uid || orderData.userId || orderCustInfo.uid || orderData.customerId;
  const orderDocId = orderCust.id || orderCustInfo.id;
  const orderAccountId = orderCust.accountId || orderCustInfo.accountId;
  const orderCode = orderCust.customerCode || orderCustInfo.customerCode;
  const orderEmail = (orderCust.email || orderCustInfo.email || orderData.email || '').trim().toLowerCase();
  const orderPhone = normalizePhone(orderCust.phone || orderCustInfo.phone || orderData.walkInPhone || orderData.phone);

  if (targetIds.length > 0) {
    if (
      (orderUid && orderUid !== 'WALK-IN' && targetIds.includes(orderUid)) ||
      (orderDocId && orderDocId !== 'WALK-IN' && targetIds.includes(orderDocId)) ||
      (orderAccountId && targetIds.includes(orderAccountId)) ||
      (orderCode && targetIds.includes(orderCode))
    ) {
      return true;
    }
  }

  if (custEmail && custEmail.includes('@') && orderEmail && orderEmail.includes('@') && custEmail === orderEmail) {
    return true;
  }

  if (custPhone && custPhone.length >= 9 && orderPhone && orderPhone.length >= 9 && custPhone === orderPhone) {
    return true;
  }

  return false;
};

/**
 * 🛡️ Deduplicate customer records by canonical uid/id, preserving highest lastOrderDate / updatedAt
 */
const dedupeCustomersByUid = (users) => {
  if (!Array.isArray(users) || users.length === 0) return [];
  const byKey = new Map();

  for (const user of users) {
    if (!user) continue;
    const key = user.uid || user.id;
    if (!key) continue;

    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, user);
      continue;
    }

    const existingLastOrder = Number(existing.lastOrderDate || existing.stats?.lastOrderDate || existing.stats?.lastPurchaseDate || 0);
    const candidateLastOrder = Number(user.lastOrderDate || user.stats?.lastOrderDate || user.stats?.lastPurchaseDate || 0);
    const existingUpdated = Number(existing.updatedAt || 0);
    const candidateUpdated = Number(user.updatedAt || 0);

    const preferCandidate =
      candidateLastOrder > existingLastOrder ||
      (candidateLastOrder === existingLastOrder && candidateUpdated >= existingUpdated);

    const primary = preferCandidate ? user : existing;
    const secondary = preferCandidate ? existing : user;

    const merged = { ...secondary };
    for (const [k, v] of Object.entries(primary)) {
      if (v !== undefined && v !== null && v !== '') {
        merged[k] = v;
      }
    }
    const maxLastOrder = Math.max(existingLastOrder, candidateLastOrder);
    if (maxLastOrder > 0) {
      merged.lastOrderDate = maxLastOrder;
    }
    byKey.set(key, merged);
  }

  return Array.from(byKey.values());
};

/**
 * 💎 Filter out staff & deleted records, deduplicate by uid/id, then sort by Last Order -> 30D Sales -> Wallet
 */
export const filterAndSortCustomers = (users) => {
  if (!Array.isArray(users)) return [];

  const customersOnly = dedupeCustomersByUid(
    users.filter(user =>
      (!user.role || !STAFF_ROLES.includes(user.role)) &&
      user.status !== 'deleted' &&
      user.status !== 'merged' &&
      user.isActive !== false
    )
  );

  return customersOnly.sort((a, b) => {
    const lastOrderA = Number(a.lastOrderDate || a.stats?.lastOrderDate || a.stats?.lastPurchaseDate || 0);
    const lastOrderB = Number(b.lastOrderDate || b.stats?.lastOrderDate || b.stats?.lastPurchaseDate || 0);
    if (lastOrderB !== lastOrderA) return lastOrderB - lastOrderA;

    const salesA = Number(a.sales30Days || a.stats?.sales30Days || a.stats?.monthlySales || 0);
    const salesB = Number(b.sales30Days || b.stats?.sales30Days || b.stats?.monthlySales || 0);
    if (salesB !== salesA) return salesB - salesA;

    const walletA = Number(a.walletBalance || 0);
    const walletB = Number(b.walletBalance || 0);
    return walletB - walletA;
  });
};

/**
 * 📦 Read cached customer directory from SessionStorage (with LocalStorage fallback)
 */
export const readCachedCustomers = async () => {
  let cachedUsers = [];
  let lastSync = 0;

  if (typeof window === 'undefined') {
    return { cachedUsers, lastSync };
  }

  try {
    const sessionData = window.sessionStorage.getItem(CUSTOMER_CACHE_KEY);
    const sessionSync = window.sessionStorage.getItem(CUSTOMER_LAST_SYNC_KEY);

    if (sessionData) {
      cachedUsers = safeJsonParse(sessionData) || [];
      if (sessionSync) lastSync = parseInt(sessionSync, 10) || 0;
    } else {
      // LocalStorage fallback for continuity
      const localData = localStorage.getItem(CUSTOMER_CACHE_KEY);
      const localSync = localStorage.getItem(CUSTOMER_LAST_SYNC_KEY);
      if (localData) {
        cachedUsers = safeJsonParse(localData) || [];
        if (localSync) lastSync = parseInt(localSync, 10) || 0;
        // Promote to sessionStorage
        window.sessionStorage.setItem(CUSTOMER_CACHE_KEY, localData);
        if (localSync) window.sessionStorage.setItem(CUSTOMER_LAST_SYNC_KEY, localSync);
      }
    }
  } catch (err) {
    console.error("Failed to parse customer cache:", err);
    cachedUsers = [];
  }

  return { cachedUsers, lastSync };
};

/**
 * 🧹 Clear cached customers from SessionStorage & LocalStorage
 */
export const clearCachedCustomers = () => {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(CUSTOMER_CACHE_KEY);
    window.sessionStorage.removeItem(CUSTOMER_LAST_SYNC_KEY);
    window.sessionStorage.removeItem(CUSTOMER_CATALOG_VERSION_KEY);
    localStorage.removeItem(CUSTOMER_CACHE_KEY);
    localStorage.removeItem(CUSTOMER_LAST_SYNC_KEY);
    localStorage.removeItem(CUSTOMER_CATALOG_VERSION_KEY);
  } catch (e) {
    console.warn("Failed to clear customer cache:", e);
  }
};

/**
 * 💾 Write customer directory to SessionStorage & LocalStorage
 * Use `advanceSyncTime: false` for local-only patches (e.g. post-billing lastOrderDate/stats)
 * so `CUSTOMER_LAST_SYNC_KEY` never leaps ahead of other terminals' un-synced creations.
 */
export const writeCachedCustomers = (customersList, serverVersion = null, options = {}) => {
  if (typeof window === 'undefined' || !Array.isArray(customersList)) return;

  const { advanceSyncTime = true, syncTimeMs = null } = options || {};

  try {
    const serialized = JSON.stringify(customersList);
    window.sessionStorage.setItem(CUSTOMER_CACHE_KEY, serialized);
    localStorage.setItem(CUSTOMER_CACHE_KEY, serialized);

    if (advanceSyncTime !== false) {
      const resolvedSyncMs =
        typeof syncTimeMs === 'number' && Number.isFinite(syncTimeMs) && syncTimeMs > 0
          ? Math.floor(syncTimeMs)
          : Date.now();
      const syncTime = resolvedSyncMs.toString();
      window.sessionStorage.setItem(CUSTOMER_LAST_SYNC_KEY, syncTime);
      localStorage.setItem(CUSTOMER_LAST_SYNC_KEY, syncTime);
    }

    if (serverVersion !== null && serverVersion !== undefined) {
      window.sessionStorage.setItem(CUSTOMER_CATALOG_VERSION_KEY, String(serverVersion));
      localStorage.setItem(CUSTOMER_CATALOG_VERSION_KEY, String(serverVersion));
    }
  } catch (err) {
    console.error("Failed to write customer cache:", err);
  }
};

/**
 * 🧹 Recursively strip `undefined` values from plain objects/arrays before Firestore writes.
 */
export const stripUndefinedDeep = (val) => {
  if (Array.isArray(val)) {
    return val.map(stripUndefinedDeep).filter((v) => v !== undefined);
  }
  if (val && Object.prototype.toString.call(val) === '[object Object]') {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      if (v === undefined) continue;
      const cleaned = stripUndefinedDeep(v);
      if (cleaned !== undefined) {
        out[k] = cleaned;
      }
    }
    return out;
  }
  return val;
};

/**
 * 📦 Build a compact, undefined-free directory entry for `catalogs/customers_directory`.
 * Omits redundant duplicate keys (`shippingAddress`, `legacyAddress`, identical display/account names)
 * to keep document size well below Firestore's 1 MiB limit.
 */
export const buildCompactDirectoryEntry = (customer = {}, explicitId = null) => {
  const targetId = explicitId || customer.uid || customer.id || '';
  const resolvedName =
    customer.storeName ||
    customer.accountName ||
    customer.displayName ||
    customer.name ||
    (customer.firstName ? `${customer.firstName} ${customer.lastName || ''}`.trim() : '') ||
    'ลูกค้าทั่วไป';
  const resolvedPhone =
    customer.phone && customer.phone !== '-'
      ? customer.phone
      : (customer.phoneNumber && customer.phoneNumber !== '-' ? customer.phoneNumber : '-');
  const resolvedAccountId =
    customer.accountId ||
    customer.customerCode ||
    (targetId ? String(targetId).substring(0, 8).toUpperCase() : '');
  const resolvedRole = customer.role || customer.rank || 'Customer';

  const entry = {
    uid: targetId,
    id: targetId,
    storeName: resolvedName,
    phone: resolvedPhone,
    role: resolvedRole,
    accountId: resolvedAccountId,
    walletBalance: Number(customer.walletBalance || 0),
    creditPoints: Number(customer.creditPoints || 0),
    totalAccumulatedPoints: Number(customer.totalAccumulatedPoints ?? customer.points ?? customer.creditPoints ?? 0),
    isActive: customer.isActive !== false,
    status: customer.status || 'active',
    isManualCustomer: Boolean(customer.isManualCustomer)
  };

  if (customer.accountName && customer.accountName !== resolvedName) entry.accountName = customer.accountName;
  if (customer.displayName && customer.displayName !== resolvedName) entry.displayName = customer.displayName;
  if (customer.name && customer.name !== resolvedName) entry.name = customer.name;
  const contact = customer.contactName || customer.firstName || '';
  if (contact && contact !== resolvedName) entry.contactName = contact;
  if (customer.customerCode && customer.customerCode !== resolvedAccountId) entry.customerCode = customer.customerCode;
  if (customer.rank && customer.rank !== resolvedRole) entry.rank = customer.rank;

  const courier = customer.logisticProvider || customer.preferredCourier || '';
  if (courier) entry.logisticProvider = courier;
  const logNote = customer.logisticNote || customer.shippingNotes || '';
  if (logNote) entry.logisticNote = logNote;
  if (customer.taxId) entry.taxId = customer.taxId;
  if (customer.hasTaxInfo || customer.taxId) entry.hasTaxInfo = true;
  const branch = customer.branch || customer.taxInvoice?.branch || '';
  if (branch) entry.branch = branch;
  if (customer.email) entry.email = customer.email;
  if (customer.lineId) entry.lineId = customer.lineId;
  const fb = customer.facebook || customer.facebookUrl || '';
  if (fb) entry.facebook = fb;
  if (customer.source) entry.source = customer.source;

  const lastOrder = parseTimestampNumber(customer.lastOrderDate || customer.stats?.lastOrderDate || 0);
  if (lastOrder > 0) entry.lastOrderDate = lastOrder;
  const sales30 = Number(customer.sales30Days || 0);
  if (sales30 > 0) entry.sales30Days = sales30;
  const count30 = Number(customer.orderCount30Days || 0);
  if (count30 > 0) entry.orderCount30Days = count30;

  if (customer.address && typeof customer.address === 'object') {
    const addrLine = String(customer.address.addressLine || customer.address.fullAddress || '').trim();
    const subDistrict = String(customer.address.subDistrict || '').trim();
    const district = String(customer.address.district || '').trim();
    const province = String(customer.address.province || '').trim();
    const zipCode = String(customer.address.zipCode || customer.address.postalCode || '').trim();
    const compactAddr = {};
    if (addrLine) compactAddr.addressLine = addrLine;
    if (subDistrict) compactAddr.subDistrict = subDistrict;
    if (district) compactAddr.district = district;
    if (province) compactAddr.province = province;
    if (zipCode) compactAddr.zipCode = zipCode;
    if (Object.keys(compactAddr).length > 0) entry.address = compactAddr;
  } else if (typeof customer.address === 'string' && customer.address.trim()) {
    entry.address = customer.address.trim();
  }

  return stripUndefinedDeep(entry);
};

/**
 * ⚡ Fetch pre-bundled customer directory chunk + metadata (`generatedAtMs`) from Firestore catalogs.
 */
export const fetchCustomerDirectoryChunkWithMeta = async () => {
  try {
    const dirRef = doc(db, getCollectionPath('catalogs'), 'customers_directory');
    const dirSnap = await getDoc(dirRef);

    if (!dirSnap.exists()) return null;

    const dirData = dirSnap.data();
    const generatedAtMs = parseTimestampNumber(dirData.generatedAt || dirData.updatedAt) || 0;
    let rawCustomers = Array.isArray(dirData.customers) ? dirData.customers : (Array.isArray(dirData.items) ? dirData.items : []);
    const chunkCount = Number(dirData.chunkCount || 0);

    // Multi-chunk partition support (when catalog exceeds single document limit)
    if (rawCustomers.length === 0 && chunkCount > 0) {
      const chunkPromises = [];
      for (let i = 1; i <= chunkCount; i++) {
        chunkPromises.push(getDoc(doc(db, getCollectionPath('catalogs'), `customers_directory_p${i}`)));
      }
      const chunkSnaps = await Promise.all(chunkPromises);
      chunkSnaps.forEach(snap => {
        if (snap.exists()) {
          const cData = snap.data();
          const items = Array.isArray(cData.customers) ? cData.customers : (Array.isArray(cData.items) ? cData.items : []);
          rawCustomers.push(...items);
        }
      });
    }

    if (rawCustomers.length === 0) return null;

    const customers = rawCustomers.map(item => {
      const resolvedName = item.storeName || item.accountName || item.displayName || item.name || (item.firstName ? `${item.firstName} ${item.lastName || ''}`.trim() : '') || 'ลูกค้าทั่วไป';
      const resolvedPhone = item.phone && item.phone !== '-' ? item.phone : (item.phoneNumber && item.phoneNumber !== '-' ? item.phoneNumber : '-');
      const resolvedAccountId = item.accountId || item.customerCode || (item.id || item.uid)?.substring(0, 8)?.toUpperCase() || '';
      const totalAccPts = Number(item.totalAccumulatedPoints ?? item.points ?? item.creditPoints ?? 0);

      let restoredAddress = item.address || null;
      if (restoredAddress && typeof restoredAddress === 'object') {
        const zip = restoredAddress.zipCode || restoredAddress.postalCode || '';
        restoredAddress = {
          ...restoredAddress,
          zipCode: zip,
          postalCode: zip
        };
      }

      return {
        id: item.uid || item.id,
        uid: item.uid || item.id,
        ...item,
        name: resolvedName,
        storeName: item.storeName || resolvedName,
        displayName: item.displayName || resolvedName,
        accountName: item.accountName || resolvedName,
        phone: resolvedPhone,
        phoneNumber: resolvedPhone,
        logisticProvider: item.logisticProvider || item.preferredCourier || '',
        preferredCourier: item.preferredCourier || item.logisticProvider || '',
        logisticNote: item.logisticNote || '',
        role: item.role || item.rank || 'Customer',
        rank: item.rank || item.role || 'Customer',
        accountId: resolvedAccountId,
        customerCode: item.customerCode || resolvedAccountId,
        walletBalance: Number(item.walletBalance || 0),
        creditPoints: Number(item.creditPoints || item.points || 0),
        totalAccumulatedPoints: totalAccPts,
        points: totalAccPts,
        hasTaxInfo: Boolean(item.hasTaxInfo || item.taxId),
        address: restoredAddress,
        legacyAddress: item.legacyAddress || null,
        shippingAddress: item.shippingAddress || null,
        taxId: item.taxId || null,
        branch: item.branch || item.taxInvoice?.branch || '',
        shippingNotes: item.shippingNotes || '',
        contactName: item.contactName || '',
        lastOrderDate: parseTimestampNumber(item.lastOrderDate || item.stats?.lastOrderDate || 0),
        sales30Days: Number(item.sales30Days || 0),
        orderCount30Days: Number(item.orderCount30Days || 0),
        email: item.email || '',
        lastLogin: item.lastLogin || null,
        photoURL: item.photoURL || '',
        isManualCustomer: Boolean(item.isManualCustomer),
        source: item.source || '',
        status: item.status || 'active',
        isActive: item.isActive !== false,
        createdAt: item.createdAt?.toMillis ? item.createdAt.toMillis() : (typeof item.createdAt === 'number' ? item.createdAt : Date.now()),
        updatedAt: item.updatedAt?.toMillis ? item.updatedAt.toMillis() : (typeof item.updatedAt === 'number' ? item.updatedAt : Date.now())
      };
    });

    return {
      customers,
      generatedAtMs,
      totalCustomers: Number(dirData.totalCustomers || customers.length),
      chunkCount
    };
  } catch (err) {
    console.warn("⚠️ Customers directory chunk fallback error:", err.message);
    return null;
  }
};

/**
 * ⚡ Fetch pre-bundled customer directory chunk from Firestore catalogs
 * Preserves 100% of fields (accountId, storeName, phone, address, etc.)
 */
export const fetchCustomerDirectoryChunk = async () => {
  const res = await fetchCustomerDirectoryChunkWithMeta();
  return res?.customers || null;
};

/**
 * 🚀 Bounded Delta Fetching from Firestore users collection
 */
export const fetchCustomersFromFirestore = async (lastSyncTime = 0, cachedUsers = []) => {
  const isIncremental = lastSyncTime > 0 && cachedUsers.length > 0;
  let q;

  if (isIncremental) {
    const bufferMs = 5 * 60 * 1000; // 5-minute safety window
    const safeSyncTime = Math.max(0, lastSyncTime - bufferMs);
    q = query(
      collection(db, getCollectionPath('users')),
      where('updatedAt', '>', Timestamp.fromMillis(safeSyncTime)),
      limit(300)
    );
  } else {
    q = query(
      collection(db, getCollectionPath('users')),
      orderBy('createdAt', 'desc'),
      limit(300)
    );
  }

  const snapshot = await getDocs(q);
  if (snapshot.empty && isIncremental) {
    return { updatedUsers: cachedUsers, hasChanges: false };
  }

  const fetchedData = snapshot.docs.map(d => {
    const data = d.data();
    const resolvedName = data.storeName || data.accountName || data.displayName || data.name || (data.firstName ? `${data.firstName} ${data.lastName || ''}`.trim() : '') || 'ลูกค้าทั่วไป';
    const resolvedPhone = data.phone && data.phone !== '-' ? data.phone : (data.phoneNumber && data.phoneNumber !== '-' ? data.phoneNumber : '-');
    const resolvedAccountId = data.accountId || data.customerCode || d.id.substring(0, 8).toUpperCase();

    return {
      id: d.id,
      uid: d.id,
      ...data,
      name: resolvedName,
      storeName: data.storeName || resolvedName,
      displayName: data.displayName || resolvedName,
      accountName: data.accountName || resolvedName,
      phone: resolvedPhone,
      phoneNumber: resolvedPhone,
      logisticProvider: data.logisticProvider || data.preferredCourier || '',
      preferredCourier: data.preferredCourier || data.logisticProvider || '',
      role: data.role || 'Customer',
      rank: data.rank || data.role || 'Customer',
      accountId: resolvedAccountId,
      customerCode: data.customerCode || resolvedAccountId,
      walletBalance: Number(data.walletBalance || 0),
      creditPoints: Number(data.creditPoints || data.stats?.rewardPoints || 0),
      hasTaxInfo: Boolean(data.hasTaxInfo || data.taxId || data.taxInfo || data.taxAddress),
      lastOrderDate: parseTimestampNumber(data.lastOrderDate || data.stats?.lastOrderDate || data.stats?.lastPurchaseDate || 0),
      sales30Days: Number(data.sales30Days || data.stats?.sales30Days || data.stats?.monthlySales || 0),
      orderCount30Days: Number(data.orderCount30Days || 0),
      createdAt: data.createdAt?.toMillis ? data.createdAt.toMillis() : data.createdAt,
      updatedAt: data.updatedAt?.toMillis ? data.updatedAt.toMillis() : data.updatedAt
    };
  });

  let mergedUsers = [];
  if (isIncremental) {
    const fetchedMap = new Map(fetchedData.map(u => [u.id, u]));
    mergedUsers = cachedUsers.map(u => {
      if (fetchedMap.has(u.id)) {
        const fetched = fetchedMap.get(u.id);
        // 🛡️ Zero-Data-Loss Guard: Do not wipe existing valid lastOrderDate with 0 or undefined from users doc
        const preservedLastOrder = Math.max(
          Number(fetched.lastOrderDate || 0),
          Number(u.lastOrderDate || 0)
        );
        return {
          ...u,
          ...fetched,
          lastOrderDate: preservedLastOrder > 0 ? preservedLastOrder : null
        };
      }
      return u;
    });
    const existingIds = new Set(cachedUsers.map(u => u.id));
    const brandNew = fetchedData.filter(u => !existingIds.has(u.id));
    mergedUsers = [...mergedUsers, ...brandNew];
  } else {
    mergedUsers = fetchedData;
  }

  return { updatedUsers: mergedUsers, hasChanges: true };
};

/**
 * 📊 Apply Active 30-day stats delta onto customer array without re-fetching individual orders
 */
export const applyActiveStatsDelta = (customersList, activeStatsMap, isFullCatalog = false) => {
  if (!Array.isArray(customersList) || customersList.length === 0) {
    return { updatedList: customersList || [], isChanged: false };
  }
  if (!activeStatsMap || Object.keys(activeStatsMap).length === 0) {
    return { updatedList: customersList, isChanged: false };
  }

  const byUid = new Map();
  const byAccount = new Map();
  const byPhone = new Map();

  Object.entries(activeStatsMap).forEach(([key, stats]) => {
    if (!stats) return;
    if (stats.uid) {
      byUid.set(stats.uid, stats);
      byUid.set(String(stats.uid).toLowerCase(), stats);
      byUid.set(String(stats.uid).toUpperCase(), stats);
    }
    byUid.set(key, stats);
    byUid.set(String(key).toLowerCase(), stats);
    byUid.set(String(key).toUpperCase(), stats);

    if (stats.accountId) {
      byAccount.set(String(stats.accountId).toUpperCase(), stats);
    }
    if (stats.phone) {
      const norm = normalizePhone(stats.phone);
      if (norm && norm.length >= 9) byPhone.set(norm, stats);
    }
  });

  let isChanged = false;

  const updatedList = customersList.map(cust => {
    const targetId = cust.uid || cust.id;
    const targetAccount = cust.accountId ? String(cust.accountId).toUpperCase() : (cust.customerCode ? String(cust.customerCode).toUpperCase() : null);
    const targetPhone = cust.phone && cust.phone !== '-' ? cust.phone : (cust.phoneNumber && cust.phoneNumber !== '-' ? cust.phoneNumber : null);
    const normPhone = targetPhone ? normalizePhone(targetPhone) : null;

    const match = (targetId ? (byUid.get(targetId) || byUid.get(String(targetId).toLowerCase()) || byUid.get(String(targetId).toUpperCase())) : null) ||
                  (targetAccount ? byAccount.get(targetAccount) : null) ||
                  (normPhone ? byPhone.get(normPhone) : null);

    const currentLastOrder = Number(cust.lastOrderDate || cust.stats?.lastOrderDate || cust.stats?.lastPurchaseDate || 0);
    const currentSales30 = Number(cust.sales30Days || 0);
    const currentOrderCount30 = Number(cust.orderCount30Days || 0);

    if (match) {
      let resolvedLastOrder = currentLastOrder;
      if (match.lastOrderDate) {
        const parsedMatchDate = parseTimestampNumber(match.lastOrderDate);
        if (parsedMatchDate > 0) {
          resolvedLastOrder = Math.max(currentLastOrder, parsedMatchDate);
        }
      }

      const newSales = match.sales30Days !== undefined ? Number(match.sales30Days) : (match.sales30d !== undefined ? Number(match.sales30d) : currentSales30);
      const newCount = match.orderCount30Days !== undefined ? Number(match.orderCount30Days) : (match.orderCount30d !== undefined ? Number(match.orderCount30d) : currentOrderCount30);

      if (resolvedLastOrder !== currentLastOrder || newSales !== currentSales30 || newCount !== currentOrderCount30) {
        isChanged = true;
        return {
          ...cust,
          lastOrderDate: resolvedLastOrder,
          sales30Days: newSales,
          orderCount30Days: newCount,
          stats: {
            ...(cust.stats || {}),
            lastOrderDate: resolvedLastOrder,
            sales30Days: newSales,
            orderCount30Days: newCount
          }
        };
      }
    } else if (isFullCatalog && (currentSales30 > 0 || currentOrderCount30 > 0)) {
      isChanged = true;
      return {
        ...cust,
        sales30Days: 0,
        orderCount30Days: 0,
        stats: {
          ...(cust.stats || {}),
          sales30Days: 0,
          orderCount30Days: 0
        }
      };
    }

    return cust;
  });

  return { updatedList: isChanged ? updatedList : customersList, isChanged };
};

/**
 * ⚡ Zero-Read / Zero-Write Local Customer Cache Patch
 * Updates `lastOrderDate` / `creditPoints` / `walletBalance` in SessionStorage & LocalStorage
 * immediately after billing without rewriting the entire `catalogs/customers_directory` doc in Firestore.
 * (Authoritative `users/{uid}` is already updated atomically inside the billing transaction;
 *  other terminals pick up the change via Bounded Delta Sync on `users.updatedAt`.)
 */
export const patchCachedCustomerLocally = async (customerPatch) => {
  if (!customerPatch || typeof window === 'undefined') return false;
  const targetId = customerPatch.uid || customerPatch.id;
  if (!targetId) return false;

  try {
    const { cachedUsers } = await readCachedCustomers();
    if (!Array.isArray(cachedUsers) || cachedUsers.length === 0) return false;

    let changed = false;
    const updated = cachedUsers.map((c) => {
      if (c.uid !== targetId && c.id !== targetId) return c;
      changed = true;
      const mergedLastOrder = Math.max(
        Number(customerPatch.lastOrderDate || 0),
        Number(c.lastOrderDate || 0)
      );
      const nextPoints =
        typeof customerPatch.creditPoints === 'number'
          ? customerPatch.creditPoints
          : c.creditPoints;
      const nextWallet =
        typeof customerPatch.walletBalance === 'number'
          ? customerPatch.walletBalance
          : c.walletBalance;
      const hasSales30 = typeof customerPatch.sales30Days === 'number';
      const hasCount30 = typeof customerPatch.orderCount30Days === 'number';
      return {
        ...c,
        ...(mergedLastOrder > 0 ? { lastOrderDate: mergedLastOrder } : {}),
        ...(nextPoints !== undefined ? { creditPoints: nextPoints, points: nextPoints } : {}),
        ...(nextWallet !== undefined ? { walletBalance: nextWallet } : {}),
        ...(hasSales30 ? { sales30Days: customerPatch.sales30Days } : {}),
        ...(hasCount30 ? { orderCount30Days: customerPatch.orderCount30Days } : {}),
        ...(hasSales30 || hasCount30 ? {
          stats: {
            ...(c.stats || {}),
            ...(mergedLastOrder > 0 ? { lastOrderDate: mergedLastOrder } : {}),
            ...(hasSales30 ? { sales30Days: customerPatch.sales30Days } : {}),
            ...(hasCount30 ? { orderCount30Days: customerPatch.orderCount30Days } : {})
          }
        } : {})
      };
    });

    if (changed) {
      writeCachedCustomers(updated, null, { advanceSyncTime: false });
    }
    return changed;
  } catch (err) {
    console.warn('⚠️ [CustomerCache] Local customer patch warning:', err?.message || err);
    return false;
  }
};

/**
 * 🔄 Auto-Sync single customer to Directory Chunk in Firestore (Client-side sync on mutation)
 */
export const syncCustomerToDirectoryChunk = async (customer, action = 'upsert') => {
  if (!customer) return;
  const targetId = customer.id || customer.uid;
  if (!targetId && action === 'delete') return;

  try {
    const dirRef = doc(db, getCollectionPath('catalogs'), 'customers_directory');
    const dirMetaSnap = await getDoc(dirRef);
    const dirMetaData = dirMetaSnap.exists() ? dirMetaSnap.data() : {};
    const chunkCount = Number(dirMetaData.chunkCount || 0);
    const hasRootCustomers = Array.isArray(dirMetaData.customers) && dirMetaData.customers.length > 0;

    const buildEntry = (sourceObj = customer) => buildCompactDirectoryEntry(sourceObj, targetId);

    const applyToItemsList = (rawItems, allowInsertIfMissing = true) => {
      let items = Array.isArray(rawItems) ? [...rawItems] : [];
      if (action === 'delete') {
        const beforeLen = items.length;
        items = items.filter(c => c.id !== targetId && c.uid !== targetId);
        return { items, mutated: items.length !== beforeLen };
      }

      const incomingPhone =
        customer.phone && customer.phone !== '-'
          ? customer.phone
          : (customer.phoneNumber && customer.phoneNumber !== '-' ? customer.phoneNumber : '');
      const newPhoneDigits = normalizePhone(incomingPhone);
      let existingIndex = targetId
        ? items.findIndex(c => c.id === targetId || c.uid === targetId)
        : -1;

      if (existingIndex < 0 && !targetId && newPhoneDigits && newPhoneDigits.length >= 9) {
        existingIndex = items.findIndex(c => {
          const candPhoneDigits = normalizePhone(c.phone || c.phoneNumber);
          return Boolean(candPhoneDigits && candPhoneDigits === newPhoneDigits);
        });
      }

      if (existingIndex >= 0) {
        const old = items[existingIndex] || {};
        // Merge safely so partial updates (e.g. creditPoints-only from returnActionService) never wipe existing profile fields
        const safeIncoming = { ...customer };
        if (!safeIncoming.phone || safeIncoming.phone === '-') delete safeIncoming.phone;
        if (!safeIncoming.phoneNumber || safeIncoming.phoneNumber === '-') delete safeIncoming.phoneNumber;
        if (!safeIncoming.role) delete safeIncoming.role;
        if (!safeIncoming.rank) delete safeIncoming.rank;
        if (safeIncoming.walletBalance === undefined) delete safeIncoming.walletBalance;
        if (safeIncoming.address === undefined) delete safeIncoming.address;
        if (!safeIncoming.storeName) delete safeIncoming.storeName;
        if (!safeIncoming.accountName) delete safeIncoming.accountName;
        if (!safeIncoming.displayName) delete safeIncoming.displayName;
        if (!safeIncoming.name || safeIncoming.name === 'ลูกค้าทั่วไป') delete safeIncoming.name;
        if (safeIncoming.isManualCustomer === undefined) delete safeIncoming.isManualCustomer;

        const merged = { ...old, ...safeIncoming };
        const mergedLastOrder = Math.max(
          Number(customer.lastOrderDate || 0),
          Number(old.lastOrderDate || 0)
        );
        merged.lastOrderDate = mergedLastOrder > 0 ? mergedLastOrder : (old.lastOrderDate || null);
        merged.sales30Days = Number(customer.sales30Days || 0) > 0 ? Number(customer.sales30Days) : Number(old.sales30Days || 0);
        merged.orderCount30Days = Number(customer.orderCount30Days || 0) > 0 ? Number(customer.orderCount30Days) : Number(old.orderCount30Days || 0);

        items[existingIndex] = buildEntry(merged);
        items = dedupeCustomersByUid(items);
        return { items, mutated: true };
      }

      if (allowInsertIfMissing) {
        items.unshift(buildEntry(customer));
        items = dedupeCustomersByUid(items);
        return { items, mutated: true };
      }

      return { items, mutated: false };
    };

    // กรณีแบ่งหลายก้อน (customers_directory_p1 .. pN)
    if (!hasRootCustomers && chunkCount > 0) {
      const allPartitionItems = [];
      let totalCount = 0;
      let upsertedInPartition = false;

      for (let i = 1; i <= chunkCount; i++) {
        const partRef = doc(db, getCollectionPath('catalogs'), `customers_directory_p${i}`);
        const partResult = await runTransaction(db, async (transaction) => {
          const partSnap = await transaction.get(partRef);
          if (!partSnap.exists()) return { items: [], mutated: false };
          const partData = partSnap.data();
          const rawList = Array.isArray(partData.customers)
            ? partData.customers
            : (Array.isArray(partData.items) ? partData.items : []);
          const allowInsert = action === 'upsert' && i === chunkCount && !upsertedInPartition;
          const { items, mutated } = applyToItemsList(rawList, allowInsert);
          if (mutated) {
            const payloadField = Array.isArray(partData.items) && !Array.isArray(partData.customers) ? 'items' : 'customers';
            transaction.set(partRef, {
              [payloadField]: items,
              updatedAt: Timestamp.now()
            }, { merge: true });
          }
          return { items, mutated };
        });
        if (action === 'upsert' && partResult.mutated) {
          upsertedInPartition = true;
        }
        totalCount += partResult.items.length;
        allPartitionItems.push(...partResult.items);
      }

      await setDoc(dirRef, {
        totalCustomers: totalCount,
        generatedAt: Timestamp.now()
      }, { merge: true });

      writeCachedCustomers(allPartitionItems, null, { advanceSyncTime: false });
      console.log(`✅ [Auto-Sync] Synchronized customer (${action}) across ${chunkCount} directory chunks. Total: ${allPartitionItems.length}`);
      return;
    }

    // กรณีก้อนเดียว (customers_directory)
    const updatedItems = await runTransaction(db, async (transaction) => {
      const dirSnap = await transaction.get(dirRef);
      let rawItems = [];

      if (dirSnap.exists()) {
        const data = dirSnap.data();
        rawItems = Array.isArray(data.customers) ? [...data.customers] : [];
      }

      const { items } = applyToItemsList(rawItems, true);

      transaction.set(dirRef, {
        chunkId: 'customers_directory',
        totalCustomers: items.length,
        generatedAt: Timestamp.now(),
        customers: items
      }, { merge: true });

      return items;
    });

    writeCachedCustomers(updatedItems, null, { advanceSyncTime: false });
    console.log(`✅ [Auto-Sync] Synchronized customer (${action}) to directory chunk with transaction. Total: ${updatedItems.length}`);
  } catch (err) {
    console.error('❌ [Auto-Sync] Failed to sync customer to directory chunk:', err);
  }
};

/**
 * 🔄 One-Time / On-Demand Reconciliation: Reconcile lastOrderDate across all customers from orders collection
 * Gathers most recent completed order per customer, updates directory chunk, and synchronizes local cache.
 */
export const reconcileCustomerLastOrderDates = async () => {
  try {
    const ordersRef = collection(db, getCollectionPath('orders'));
    // Read recent paid/completed/approved orders (capped safely to limit(500) to protect quota)
    const ordersSnap = await getDocs(query(ordersRef, orderBy('createdAt', 'desc'), limit(500)));

    const customerLastOrderMap = new Map();

    ordersSnap.forEach(oDoc => {
      const oData = oDoc.data() || {};
      const statusLower = (oData.orderStatus || oData.status || '').toLowerCase();
      const payStatusLower = (oData.paymentStatus || '').toLowerCase();
      if (['cancelled', 'void', 'deleted', 'draft', 'ยกเลิก'].includes(statusLower) || ['cancelled', 'ยกเลิก'].includes(payStatusLower)) return;

      const orderTime = parseTimestampNumber(oData.createdAt);
      if (!orderTime) return;

      const uid = oData.customer?.uid || oData.customerUid || oData.customerId || oData.userId;
      const accountId = oData.customer?.accountId ? String(oData.customer.accountId).toUpperCase() : null;
      const rawPhone = oData.customer?.phone || oData.customerPhone || oData.phone;
      const phone = normalizePhone(rawPhone);

      if (uid && uid !== 'WALK-IN') {
        const prev = customerLastOrderMap.get(uid) || 0;
        if (orderTime > prev) customerLastOrderMap.set(uid, orderTime);
      }
      if (accountId) {
        const prev = customerLastOrderMap.get(accountId) || 0;
        if (orderTime > prev) customerLastOrderMap.set(accountId, orderTime);
      }
      if (phone && phone.length >= 9) {
        const prev = customerLastOrderMap.get(phone) || 0;
        if (orderTime > prev) customerLastOrderMap.set(phone, orderTime);
      }
    });

    if (customerLastOrderMap.size === 0) {
      return { success: true, updatedCount: 0 };
    }

    const dirRef = doc(db, getCollectionPath('catalogs'), 'customers_directory');

    let updatedCount = 0;
    const updatedItems = await runTransaction(db, async (transaction) => {
      const dirSnap = await transaction.get(dirRef);
      if (!dirSnap.exists()) return [];

      const data = dirSnap.data();
      const items = Array.isArray(data.customers) ? [...data.customers] : [];

      items.forEach(c => {
        const uid = c.uid || c.id;
        const acc = c.accountId ? String(c.accountId).toUpperCase() : (c.customerCode ? String(c.customerCode).toUpperCase() : null);
        const normPhone = normalizePhone(c.phone || c.phoneNumber);

        const matchedTime = customerLastOrderMap.get(uid) || 
          (acc ? customerLastOrderMap.get(acc) : 0) || 
          (normPhone ? customerLastOrderMap.get(normPhone) : 0) || 0;

        if (matchedTime > 0) {
          const currentTime = parseTimestampNumber(c.lastOrderDate);
          if (matchedTime > currentTime) {
            c.lastOrderDate = matchedTime;
            updatedCount++;
          }
        }
      });

      transaction.set(dirRef, {
        chunkId: 'customers_directory',
        totalCustomers: items.length,
        generatedAt: Timestamp.now(),
        customers: items
      }, { merge: true });

      return items;
    });

    if (updatedItems.length > 0) {
      writeCachedCustomers(updatedItems);
    }

    return { success: true, updatedCount };
  } catch (err) {
    console.error("Failed to reconcile customer last order dates:", err);
    return { success: false, error: err.message };
  }
};

