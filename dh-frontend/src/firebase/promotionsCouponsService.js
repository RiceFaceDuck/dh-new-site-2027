import { collection, getDocs, query, where, limit } from 'firebase/firestore';
import { db } from './config';
import { getCollectionPath } from 'dh-shared/src/firebase/pathUtils';
import { safeJsonParse } from 'dh-shared';

const CACHE_KEY = 'dh_promotions_coupons_cache_v1';
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 นาที

export const fetchActivePromotionsCoupons = async (forceRefresh = false) => {
  if (!forceRefresh) {
    try {
      const raw = sessionStorage.getItem(CACHE_KEY);
      if (raw) {
        const parsed = safeJsonParse(raw);
        if (parsed && Array.isArray(parsed.items) && Date.now() - Number(parsed.timestamp || 0) < CACHE_TTL_MS) {
          return parsed.items;
        }
      }
    } catch {
      // ignore sessionStorage errors
    }
  }

  try {
    const q = query(
      collection(db, getCollectionPath('promotions_coupons')),
      where('isActive', '==', true),
      limit(20)
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({
      id: d.id,
      ...d.data()
    }));

    try {
      sessionStorage.setItem(
        CACHE_KEY,
        JSON.stringify({ items, timestamp: Date.now() })
      );
    } catch {
      // ignore sessionStorage errors
    }

    return items;
  } catch (err) {
    console.warn('⚠️ [promotionsCouponsService] Fetch failed:', err?.message);
    return [];
  }
};
