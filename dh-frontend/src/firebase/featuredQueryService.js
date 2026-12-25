import { doc, getDoc, collection, query, where, orderBy, limit, getDocs } from 'firebase/firestore';
import { db } from './config';
import { getCollectionPath } from 'dh-shared/src/firebase/pathUtils';

const CONFIG_DOC_ID = 'featured_config';
const CONFIG_COLLECTION = 'settings';
const PRODUCTS_COLLECTION = 'products';
const CATALOGS_COLLECTION = 'catalogs';
const SHOWCASE_DOC_ID = 'home_showcase';
const BATTERY_EXCLUSION_RE = /(?:battery|แบตเตอรี่|แบต\b|batt\b|^bat)/i;

// Cache mechanism to save Firebase reads (5 minutes)
let cache = {
  data: null,
  lastFetch: 0
};
const CACHE_DURATION = 5 * 60 * 1000;

const getPopularityScore = (item) => {
  const explicit = item?.isBestSeller ? 1_000_000 : 0;
  const sales = Number(item?.sales30D ?? item?.salesCount ?? item?.soldCount ?? 0) || 0;
  const views = Number(item?.viewCount ?? 0) || 0;
  return explicit + sales * 1000 + views;
};

const selectBestSellers = (pool = [], limitCount = 5) => {
  const eligible = (Array.isArray(pool) ? pool : []).filter((p) => {
    if (!p || p.isActive === false) return false;
    return !BATTERY_EXCLUSION_RE.test(`${p.sku || ''} ${p.name || ''} ${p.category || ''}`);
  });

  const inStockPriced = eligible.filter(
    (p) => Number(p.retailPrice ?? p.price ?? 0) > 0 && Number(p.stockQuantity ?? p.stock ?? 0) > 0 && !p.isOutOfStock
  );
  const pricedFallback = eligible.filter((p) => Number(p.retailPrice ?? p.price ?? 0) > 0);
  const candidates = inStockPriced.length >= limitCount ? inStockPriced : pricedFallback;

  return candidates
    .map((item, idx) => ({ item, idx, score: getPopularityScore(item) }))
    .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.idx - b.idx))
    .slice(0, limitCount)
    .map((entry) => entry.item);
};

async function loadShowcasePool(minCount = 15) {
  const now = Date.now();
  if (cache.data && cache.data.length >= minCount && (now - cache.lastFetch < CACHE_DURATION)) {
    return cache.data;
  }

  // 🛡️ TIER 1: Low-Quota Shield (1 Read from catalogs/home_showcase, pre-sorted by sales30D desc)
  try {
    const showcaseRef = doc(db, getCollectionPath(CATALOGS_COLLECTION), SHOWCASE_DOC_ID);
    const showcaseSnap = await getDoc(showcaseRef);
    if (showcaseSnap.exists()) {
      const data = showcaseSnap.data();
      if (data && Array.isArray(data.items) && data.items.length > 0) {
        const mappedShowcase = data.items.map((p) => {
          const qty = Number(p.stockQuantity ?? p.stock ?? p.qty ?? 0);
          const rawRetail = Number(p.retailPrice ?? p.RetailPrice ?? 0);
          const retail = Number.isFinite(rawRetail) && rawRetail > 0 ? rawRetail : 0;
          return {
            id: p.sku,
            sku: p.sku,
            name: p.name,
            price: retail,
            retailPrice: retail,
            stockQuantity: qty,
            stock: qty,
            imageUrl: p.imageUrl || null,
            category: p.category || '',
            brand: p.brand || 'OEM',
            sales30D: Number(p.sales30D ?? 0) || 0,
            salesCount: Number(p.salesCount ?? 0) || 0,
            soldCount: Number(p.soldCount ?? 0) || 0,
            viewCount: Number(p.viewCount ?? 0) || 0,
            isBestSeller: Boolean(p.isBestSeller),
            isActive: true,
            hasStock: retail > 0 && qty > 0,
            inStock: retail > 0 && qty > 0
          };
        });

        cache.data = mappedShowcase;
        cache.lastFetch = now;
        return mappedShowcase;
      }
    }
  } catch (errShowcase) {
    console.warn("⚠️ Showcase chunk read failed, falling back to direct query:", errShowcase);
  }

  // 🛡️ TIER 2: Direct products fallback
  const productsRef = collection(db, getCollectionPath(PRODUCTS_COLLECTION));
  const randomSeed = Math.random();
  const fetchPoolSize = minCount * 3;

  const q1 = query(
    productsRef,
    where('randomSeed', '>=', randomSeed),
    orderBy('randomSeed'),
    limit(fetchPoolSize)
  );

  const q2 = query(
    productsRef,
    where('randomSeed', '<', randomSeed),
    orderBy('randomSeed'),
    limit(fetchPoolSize)
  );

  const [snap1, snap2] = await Promise.all([getDocs(q1), getDocs(q2)]);
  const mapDirectDoc = (d) => {
    const raw = d.data();
    const retail = Number(raw.retailPrice ?? raw.RetailPrice ?? 0);
    const safeRetail = Number.isFinite(retail) && retail > 0 ? retail : 0;
    const { Price: _w, wholesalePrice: _wp, ...rest } = raw;
    return { ...rest, id: d.id, price: safeRetail, retailPrice: safeRetail };
  };

  const products = [...snap1.docs.map(mapDirectDoc), ...snap2.docs.map(mapDirectDoc)];
  const activeProducts = products.filter((p) => p.isActive !== false);
  const inStockProducts = activeProducts.filter((p) => Number(p.stockQuantity ?? 0) > 0);
  const pool = inStockProducts.length >= minCount ? inStockProducts : activeProducts;

  cache.data = pool;
  cache.lastFetch = now;
  return pool;
}

export const featuredQueryService = {
  /**
   * Fetch configuration for Featured Spares
   */
  async getConfig() {
    try {
      const docRef = doc(db, getCollectionPath(CONFIG_COLLECTION), CONFIG_DOC_ID);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        return docSnap.data();
      }
      return { isActive: true, displayLimit: 15 };
    } catch (error) {
      console.error("Error fetching featured config:", error);
      return { isActive: true, displayLimit: 15 }; // Fallback
    }
  },

  /**
   * Return both Best Sellers (top 5) and randomized Featured Spares from 1 shared cached pool (+0 extra reads)
   * @param {number} featuredLimit
   * @param {number} bestSellerLimit
   */
  async getHomeShowcaseBundle(featuredLimit = 15, bestSellerLimit = 5) {
    try {
      const pool = await loadShowcasePool(Math.max(featuredLimit + bestSellerLimit, 15));
      const bestSellers = selectBestSellers(pool, bestSellerLimit);
      const bestIds = new Set(bestSellers.map((p) => p.id || p.sku));
      const nonDuplicatePool = pool.filter((p) => !bestIds.has(p.id || p.sku));
      const featuredSource = nonDuplicatePool.length >= featuredLimit ? nonDuplicatePool : pool;
      const featured = [...featuredSource].sort(() => 0.5 - Math.random()).slice(0, featuredLimit);
      return { bestSellers, featured };
    } catch (error) {
      console.error("Error fetching home showcase bundle:", error);
      const fallback = await this.getRandomFeaturedProducts(featuredLimit);
      return { bestSellers: selectBestSellers(fallback, bestSellerLimit), featured: fallback };
    }
  },

  /**
   * Fetch truly randomized active products using catalogs/home_showcase with direct fallback
   * @param {number} limitCount
   */
  async getRandomFeaturedProducts(limitCount = 15) {
    try {
      const pool = await loadShowcasePool(limitCount);
      return [...pool].sort(() => 0.5 - Math.random()).slice(0, limitCount);
    } catch (error) {
      console.error("Error fetching random products:", error);
      const fallbackQuery = query(
        collection(db, getCollectionPath(PRODUCTS_COLLECTION)),
        limit(limitCount * 2)
      );
      const fallbackSnap = await getDocs(fallbackQuery);
      const fbProducts = fallbackSnap.docs.map((d) => {
        const raw = d.data();
        const retail = Number(raw.retailPrice ?? raw.RetailPrice ?? 0);
        const safeRetail = Number.isFinite(retail) && retail > 0 ? retail : 0;
        const { Price: _w, wholesalePrice: _wp, ...rest } = raw;
        return { ...rest, id: d.id, price: safeRetail, retailPrice: safeRetail };
      });
      return fbProducts.filter((p) => p.isActive !== false).slice(0, limitCount);
    }
  }
};
