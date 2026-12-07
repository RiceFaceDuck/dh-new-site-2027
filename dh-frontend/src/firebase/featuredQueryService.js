import { doc, getDoc, collection, query, where, orderBy, limit, getDocs } from 'firebase/firestore';
import { db } from './config';
import { getCollectionPath } from 'dh-shared/src/firebase/pathUtils';

const CONFIG_DOC_ID = 'featured_config';
const CONFIG_COLLECTION = 'settings';
const PRODUCTS_COLLECTION = 'products';
const CATALOGS_COLLECTION = 'catalogs';
const SHOWCASE_DOC_ID = 'home_showcase';

// Cache mechanism to save Firebase reads (5 minutes)
let cache = {
  data: null,
  lastFetch: 0
};
const CACHE_DURATION = 5 * 60 * 1000;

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
      return { isActive: true, displayLimit: 8 };
    } catch (error) {
      console.error("Error fetching featured config:", error);
      return { isActive: true, displayLimit: 8 }; // Fallback
    }
  },

  /**
   * Fetch truly randomized active products using catalogs/home_showcase with direct fallback
   * @param {number} limitCount 
   */
  async getRandomFeaturedProducts(limitCount = 8) {
    try {
      const now = Date.now();
      if (cache.data && cache.data.length >= limitCount && (now - cache.lastFetch < CACHE_DURATION)) {
        // Return a fresh shuffled slice of the cached data
        return [...cache.data].sort(() => 0.5 - Math.random()).slice(0, limitCount);
      }

      // 🛡️ TIER 1: Low-Quota Shield (1 Read from catalogs/home_showcase)
      try {
        const showcaseRef = doc(db, getCollectionPath(CATALOGS_COLLECTION), SHOWCASE_DOC_ID);
        const showcaseSnap = await getDoc(showcaseRef);
        if (showcaseSnap.exists()) {
          const data = showcaseSnap.data();
          if (data && Array.isArray(data.items) && data.items.length > 0) {
            const mappedShowcase = data.items.map(p => {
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
                stock: qty, // Explicit numeric stock
                imageUrl: p.imageUrl || null,
                category: p.category || '',
                brand: p.brand || 'OEM',
                isActive: true,
                hasStock: retail > 0 && qty > 0,
                inStock: retail > 0 && qty > 0
              };
            });

            // 🎲 สุ่มแบบธรรมชาติจากทั้ง 60 ชิ้น (มีทั้งตัวมีของและของหมดปนกันตามจริง)
            cache.data = mappedShowcase;
            cache.lastFetch = now;
            return [...mappedShowcase].sort(() => 0.5 - Math.random()).slice(0, limitCount);
          }
        }
      } catch (errShowcase) {
        console.warn("⚠️ Showcase chunk read failed, falling back to direct query:", errShowcase);
      }

      // 🛡️ TIER 2: Direct products fallback
      const productsRef = collection(db, getCollectionPath(PRODUCTS_COLLECTION));
      const randomSeed = Math.random();
      const fetchPoolSize = limitCount * 3;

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
      const products1 = snap1.docs.map(d => {
        const raw = d.data();
        const retail = Number(raw.retailPrice ?? raw.RetailPrice ?? 0);
        const safeRetail = Number.isFinite(retail) && retail > 0 ? retail : 0;
        const { Price: _w, wholesalePrice: _wp, ...rest } = raw;
        return { ...rest, id: d.id, price: safeRetail, retailPrice: safeRetail };
      });
      const products2 = snap2.docs.map(d => {
        const raw = d.data();
        const retail = Number(raw.retailPrice ?? raw.RetailPrice ?? 0);
        const safeRetail = Number.isFinite(retail) && retail > 0 ? retail : 0;
        const { Price: _w, wholesalePrice: _wp, ...rest } = raw;
        return { ...rest, id: d.id, price: safeRetail, retailPrice: safeRetail };
      });

      let products = [...products1, ...products2];

      // Filter active products in memory and slice to the requested limit
      const activeProducts = products.filter(p => p.isActive !== false);
      const inStockProducts = activeProducts.filter(p => Number(p.stockQuantity ?? 0) > 0);
      const pool = inStockProducts.length >= limitCount ? inStockProducts : activeProducts;

      // Save to cache before shuffling
      cache.data = pool;
      cache.lastFetch = now;

      // Shuffle the results slightly for better perceived randomness
      return [...pool].sort(() => 0.5 - Math.random()).slice(0, limitCount);
      
    } catch (error) {
      console.error("Error fetching random products:", error);
      // Fallback
      const fallbackQuery = query(
        collection(db, getCollectionPath(PRODUCTS_COLLECTION)),
        limit(limitCount * 2)
      );
      const fallbackSnap = await getDocs(fallbackQuery);
      const fbProducts = fallbackSnap.docs.map(d => {
        const raw = d.data();
        const retail = Number(raw.retailPrice ?? raw.RetailPrice ?? 0);
        const safeRetail = Number.isFinite(retail) && retail > 0 ? retail : 0;
        const { Price: _w, wholesalePrice: _wp, ...rest } = raw;
        return { ...rest, id: d.id, price: safeRetail, retailPrice: safeRetail };
      });
      return fbProducts.filter(p => p.isActive !== false).slice(0, limitCount);
    }
  }
};
