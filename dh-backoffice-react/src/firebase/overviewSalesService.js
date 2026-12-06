import {
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  Timestamp,
  doc,
  setDoc,
} from 'firebase/firestore';
import { db } from './config';
import { getCollectionPath } from 'dh-shared/src/firebase/pathUtils';

const TOP_SKU_CACHE_KEY = 'dh_overview_top_sku_30d_v1';
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes

const EXCLUDED_STATUSES = new Set([
  'cancelled',
  'canceled',
  'void',
  'voided',
  'draft',
  'deleted',
]);

const readSessionCache = () => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(TOP_SKU_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.items)) return null;
    if (Date.now() - Number(parsed.updatedAt || 0) > CACHE_TTL_MS) return null;
    return parsed;
  } catch {
    return null;
  }
};

const writeSessionCache = (payload) => {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(TOP_SKU_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
};

/**
 * ดึงสถิติยอดขายราย SKU ย้อนหลัง 30 วัน Top 20 อันดับแรกจากคอลเลกชัน orders
 * ใช้ sessionStorage แคช 15 นาทีเพื่อประหยัดโควต้าอ่าน Firestore
 */
export const fetchTopSkuSales30Days = async ({ forceRefresh = false } = {}) => {
  if (!forceRefresh) {
    const cached = readSessionCache();
    if (cached) return cached;
  }

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  thirtyDaysAgo.setHours(0, 0, 0, 0);

  const ordersRef = collection(db, getCollectionPath('orders'));
  const q = query(
    ordersRef,
    where('createdAt', '>=', Timestamp.fromDate(thirtyDaysAgo)),
    orderBy('createdAt', 'desc'),
    limit(1000)
  );

  const snapshot = await getDocs(q);
  const skuMap = new Map();
  let orderCount = 0;

  snapshot.forEach((docSnap) => {
    const order = docSnap.data();
    if (!order || order.isDeleted === true) return;

    const status = String(order.status || '').toLowerCase().trim();
    if (EXCLUDED_STATUSES.has(status)) return;

    const items = Array.isArray(order.items) ? order.items : [];
    if (items.length === 0) return;

    orderCount += 1;

    items.forEach((item) => {
      if (!item) return;
      const rawSku = item.sku || item.productCode || item.code || '';
      const sku = String(rawSku).trim();
      if (!sku) return;

      const qty = Number(item.qty ?? item.quantity ?? 1);
      if (!Number.isFinite(qty) || qty <= 0) return;

      const unitPrice = Number(item.price ?? item.unitPrice ?? 0);
      const lineTotal = Number(item.total ?? item.subtotal ?? unitPrice * qty);
      const safeRevenue = Number.isFinite(lineTotal) ? lineTotal : 0;

      const name = String(item.name || item.productName || item.title || sku).trim();
      const image =
        item.image ||
        item.imageUrl ||
        item.thumbnail ||
        (Array.isArray(item.images) ? item.images[0] : '') ||
        '';

      const existing = skuMap.get(sku);
      if (existing) {
        existing.qty += qty;
        existing.revenue += safeRevenue;
        if (!existing.image && image) existing.image = image;
        if (existing.name === existing.sku && name !== sku) existing.name = name;
      } else {
        skuMap.set(sku, {
          sku,
          name,
          image,
          qty,
          revenue: safeRevenue,
        });
      }
    });
  });

  const items = Array.from(skuMap.values())
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 20);

  const payload = {
    items,
    orderCount,
    updatedAt: Date.now(),
  };

  writeSessionCache(payload);
  return payload;
};

/**
 * บันทึกลำดับวิดเจ็ตหน้า Overview ลงในเอกสารผู้ใช้ users/{uid} (1 Write เฉพาะตอนลากสลับตำแหน่ง)
 */
export const saveUserOverviewLayout = async (uid, layoutOrder) => {
  if (!uid || !Array.isArray(layoutOrder)) return;
  const userRef = doc(db, getCollectionPath('users'), uid);
  await setDoc(userRef, { overviewLayout: layoutOrder }, { merge: true });
};
