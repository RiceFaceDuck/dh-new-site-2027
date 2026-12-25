import { initializeApp } from "../../dh-backoffice-react/node_modules/firebase/app/dist/index.mjs";
import { getAuth, signInWithEmailAndPassword } from "../../dh-backoffice-react/node_modules/firebase/auth/dist/index.mjs";
import {
  getFirestore,
  collection,
  getDocs,
  doc,
  getDoc,
  updateDoc,
  setDoc,
  query,
  where,
  serverTimestamp
} from "../../dh-backoffice-react/node_modules/firebase/firestore/dist/index.mjs";

const STAFF_ROLES = new Set([
  'พนักงานทั่วไป', 'ช่าง', 'พนักงานแพ็ค', 'บัญชี', 'แอดมิน', 'ผู้จัดการ', 'เจ้าของ',
  'Admin', 'Manager', 'Owner', 'manager', 'owner', 'admin', 'packer', 'staff',
  'developer', 'Developer', 'vp', 'VP', 'vp 1', 'VP 1', 'finance', 'Finance'
]);

const DUPLICATE_ZSTORE_UID = '1k1BjPCPHHbIsFd4XDNw';
const CANONICAL_ZSTORE_UID = 'nkxiPUX0tLcEoqMmr7i4';

function stripUndefinedDeep(val) {
  if (Array.isArray(val)) return val.map(stripUndefinedDeep).filter((v) => v !== undefined);
  if (val && Object.prototype.toString.call(val) === '[object Object]') {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      if (v === undefined) continue;
      const cleaned = stripUndefinedDeep(v);
      if (cleaned !== undefined) out[k] = cleaned;
    }
    return out;
  }
  return val;
}

function toMillisSafe(val) {
  if (!val) return 0;
  let ms = 0;
  if (typeof val === 'number') ms = val > 1e11 ? val : val * 1000;
  else if (typeof val?.toMillis === 'function') ms = val.toMillis();
  else if (typeof val?.toDate === 'function') ms = val.toDate().getTime();
  else if (typeof val?.seconds === 'number') ms = val.seconds * 1000;
  else {
    const parsed = Date.parse(String(val));
    ms = Number.isNaN(parsed) ? 0 : parsed;
  }
  return ms > 0 && ms <= Date.now() + 86_400_000 ? ms : 0;
}

function buildCompactDirectoryEntry(customer, targetId) {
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

  const lastOrder = toMillisSafe(customer.lastOrderDate || customer.stats?.lastOrderDate || 0);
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
}

function estimateBytes(val) {
  if (val === null || val === undefined) return 1;
  if (typeof val === 'boolean') return 1;
  if (typeof val === 'number') return 8;
  if (typeof val === 'string') return Buffer.byteLength(val, 'utf8') + 1;
  if (typeof val?.toMillis === 'function') return 8;
  if (Array.isArray(val)) return val.reduce((s, item) => s + estimateBytes(item), 0);
  if (typeof val === 'object') {
    return Object.entries(val).reduce((s, [k, v]) => s + Buffer.byteLength(k, 'utf8') + 1 + estimateBytes(v), 0);
  }
  return 0;
}

async function run() {
  const app = initializeApp({
    apiKey: "AIzaSyBSl7KV5HheJ4MSKR7udZkrMKQdSUBLJng",
    authDomain: "dh-notebook-69f3b.firebaseapp.com",
    projectId: "dh-notebook-69f3b"
  });
  await signInWithEmailAndPassword(getAuth(app), "ai.manager@dhnotebook.com", "Password123!");
  const db = getFirestore(app);

  // 1. Gate 2 Safety Check on duplicate Z-store (1k1BjPCPHHbIsFd4XDNw)
  const dupRef = doc(db, 'users', DUPLICATE_ZSTORE_UID);
  const dupSnap = await getDoc(dupRef);
  if (!dupSnap.exists()) {
    throw new Error(`Duplicate doc ${DUPLICATE_ZSTORE_UID} does not exist`);
  }
  const dupData = dupSnap.data();
  const [ord1, ord2, ord3] = await Promise.all([
    getDocs(query(collection(db, 'orders'), where('userId', '==', DUPLICATE_ZSTORE_UID))),
    getDocs(query(collection(db, 'orders'), where('customerUid', '==', DUPLICATE_ZSTORE_UID))),
    getDocs(query(collection(db, 'orders'), where('customer.uid', '==', DUPLICATE_ZSTORE_UID)))
  ]);
  const totalOrders = ord1.size + ord2.size + ord3.size;
  if (
    dupData.accountId !== '1K1BJPCP' ||
    Number(dupData.walletBalance || 0) !== 0 ||
    Number(dupData.creditPoints || 0) !== 0 ||
    totalOrders > 0
  ) {
    throw new Error(
      `ABORT: Safety check failed for ${DUPLICATE_ZSTORE_UID}: accountId=${dupData.accountId}, wallet=${dupData.walletBalance}, points=${dupData.creditPoints}, orders=${totalOrders}`
    );
  }

  if (dupData.status !== 'deleted' || dupData.isActive !== false) {
    await updateDoc(dupRef, {
      status: 'deleted',
      isActive: false,
      updatedAt: serverTimestamp(),
      deletedReason: `duplicate_of_${CANONICAL_ZSTORE_UID}`
    });
    console.log(`✅ Soft-deleted duplicate Z-store (${DUPLICATE_ZSTORE_UID} / 1K1BJPCP)`);
  } else {
    console.log(`ℹ️ Duplicate Z-store (${DUPLICATE_ZSTORE_UID}) was already soft-deleted`);
  }

  // 2. Rebuild catalogs/customers_directory with Compact Schema
  const dirRef = doc(db, 'catalogs', 'customers_directory');
  const existingDirSnap = await getDoc(dirRef);
  const existingDirData = existingDirSnap.exists() ? existingDirSnap.data() : {};
  const existingDirList = Array.isArray(existingDirData.customers) ? existingDirData.customers : [];
  const beforeBytes = estimateBytes(existingDirData);
  const existingByUid = new Map(existingDirList.map((c) => [c.uid || c.id, c]));

  const usersSnap = await getDocs(collection(db, 'users'));
  const compactCustomers = [];

  usersSnap.forEach((uDoc) => {
    const data = uDoc.data() || {};
    const roleStr = String(data.role || '');
    const isStaff = Boolean(data.isStaff) || STAFF_ROLES.has(roleStr) || STAFF_ROLES.has(roleStr.toLowerCase());
    if (isStaff || data.status === 'deleted' || data.status === 'merged' || data.isActive === false) {
      return;
    }

    const oldDirEntry = existingByUid.get(uDoc.id) || {};
    const userLastOrder = toMillisSafe(data.lastOrderDate || data.stats?.lastOrderDate || 0);
    const dirLastOrder = toMillisSafe(oldDirEntry.lastOrderDate || 0);
    const mergedLastOrder = Math.max(userLastOrder, dirLastOrder);

    const mergedSource = {
      ...oldDirEntry,
      ...data,
      lastOrderDate: mergedLastOrder > 0 ? mergedLastOrder : 0,
      sales30Days: Math.max(Number(data.sales30Days || 0), Number(oldDirEntry.sales30Days || 0)),
      orderCount30Days: Math.max(Number(data.orderCount30Days || 0), Number(oldDirEntry.orderCount30Days || 0))
    };

    compactCustomers.push(buildCompactDirectoryEntry(mergedSource, uDoc.id));
  });

  // Sort by lastOrderDate desc so Warm/Cold starts show active customers first
  compactCustomers.sort((a, b) => Number(b.lastOrderDate || 0) - Number(a.lastOrderDate || 0));

  const newDirPayload = {
    chunkId: 'customers_directory',
    type: existingDirData.type || 'CUSTOMERS_DIRECTORY',
    chunkCount: 1,
    totalCustomers: compactCustomers.length,
    generatedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    customers: compactCustomers
  };

  await setDoc(dirRef, newDirPayload);

  const afterBytes = estimateBytes({ ...newDirPayload, generatedAt: Date.now(), updatedAt: Date.now() });
  const zStoresInDir = compactCustomers.filter((c) => String(c.storeName || '').toLowerCase().includes('z-store'));
  const expectedMissingRecovered = [
    'N7tA7VNaeFF0S7HI79BG',
    '50zeJDMCozFxanP8LL5v',
    'KXVSP17JH2X4nFKOv2B9',
    'iKYYXG2q9X4PG41ZkBlD',
    '5pZVrGEjmza3pafE21f3',
    'QEofoxMdpSN2Ex13yxXg',
    '2ejO0wddmCzpiSQKLVID',
    'MJQls2TBB5aGvXCw4uFX'
  ];
  const dirUidSet = new Set(compactCustomers.map((c) => c.uid));
  const allRecovered = expectedMissingRecovered.every((id) => dirUidSet.has(id));

  console.log('=== REPAIR SUMMARY ===');
  console.log({
    beforeCount: existingDirList.length,
    afterCount: compactCustomers.length,
    beforeBytes,
    afterBytes,
    savedBytes: beforeBytes - afterBytes,
    reductionPct: `${Math.round(((beforeBytes - afterBytes) / beforeBytes) * 100)}%`,
    all8TodayCustomersRecovered: allRecovered,
    duplicateZStoreExcluded: !dirUidSet.has(DUPLICATE_ZSTORE_UID),
    zStoresInDir: zStoresInDir.map((z) => ({ uid: z.uid, accountId: z.accountId, creditPoints: z.creditPoints, lastOrderDate: z.lastOrderDate }))
  });
  process.exit(0);
}

run().catch((err) => {
  console.error('🔥 Repair failed:', err);
  process.exit(1);
});
