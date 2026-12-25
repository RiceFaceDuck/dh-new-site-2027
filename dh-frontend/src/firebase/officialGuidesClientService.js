import { doc, getDoc } from 'firebase/firestore';
import { db } from './config';
import { SEO_GUIDES } from '../utils/seoGuidesCatalog';

const CACHE_KEY = 'dh_official_guides_bundle_v1';
const CACHE_EXPIRY_MS = 15 * 60 * 1000;

const normalizeGuideItem = (g = {}) => ({
  ...g,
  slug: String(g.slug || '').trim().toLowerCase(),
  status: g.status === 'draft' ? 'draft' : 'published',
  categoryId: g.categoryId || 'panel',
  categoryLabel: g.categoryLabel || 'คู่มือ',
  title: String(g.title || '').trim(),
  shortTitle: String(g.shortTitle || g.title || '').trim(),
  description: String(g.description || '').trim(),
  coverImage: String(g.coverImage || '').trim(),
  youtubeUrl: String(g.youtubeUrl || '').trim(),
  readTimeMinutes: Math.max(1, Number(g.readTimeMinutes) || 3),
  updatedAt: String(g.updatedAt || '2026-12-24'),
  directAnswer: String(g.directAnswer || '').trim(),
  diagnosticTable: Array.isArray(g.diagnosticTable) ? g.diagnosticTable : [],
  steps: Array.isArray(g.steps) ? g.steps : [],
  faqs: Array.isArray(g.faqs) ? g.faqs : [],
  relatedCategoryPath: g.relatedCategoryPath || '/categories',
  relatedCategoryLabel: g.relatedCategoryLabel || 'เลือกดูอะไหล่ทั้งหมด',
  relatedBrandLinks: Array.isArray(g.relatedBrandLinks) ? g.relatedBrandLinks : [],
  relatedProductIds: Array.isArray(g.relatedProductIds) ? g.relatedProductIds : []
});

export const officialGuidesClientService = {
  getPublishedGuides: async (forceRefresh = false) => {
    if (!forceRefresh && typeof sessionStorage !== 'undefined') {
      try {
        const cached = sessionStorage.getItem(CACHE_KEY);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed?.items) && parsed.items.length > 0 && Date.now() - parsed.timestamp < CACHE_EXPIRY_MS) {
            return parsed.items;
          }
        }
      } catch {
        // ignore storage errors
      }
    }

    try {
      const ref = doc(db, 'catalogs', 'official_guides_bundle');
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const data = snap.data();
        const items = Array.isArray(data?.items)
          ? data.items
              .map(normalizeGuideItem)
              .filter((g) => g.slug && g.title && g.status !== 'draft')
          : [];
        if (items.length > 0) {
          try {
            sessionStorage.setItem(
              CACHE_KEY,
              JSON.stringify({ items, timestamp: Date.now() })
            );
          } catch {
            // ignore storage errors
          }
          return items;
        }
      }
    } catch (error) {
      console.warn('Fallback to static SEO_GUIDES:', error?.message);
    }

    return SEO_GUIDES;
  }
};

export default officialGuidesClientService;
