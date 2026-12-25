import {
  collection,
  doc,
  getDocs,
  setDoc,
  deleteDoc,
  serverTimestamp,
  writeBatch
} from 'firebase/firestore';
import { db } from './config';
import {
  DEFAULT_SEED_GUIDES,
  GUIDE_CATEGORIES,
  normalizeSlug
} from '../utils/guideCopyGuard';

const GUIDES_COLLECTION = 'official_guides';
const CATALOGS_COLLECTION = 'catalogs';
const BUNDLE_DOC_ID = 'official_guides_bundle';

const getCategoryLabelById = (categoryId) => {
  const found = GUIDE_CATEGORIES.find((c) => c.id === categoryId && c.id !== 'all');
  return found ? found.label : 'คู่มือทั่วไป';
};

const toPublicBundleItem = (guide = {}) => ({
  slug: normalizeSlug(guide.slug),
  status: guide.status === 'draft' ? 'draft' : 'published',
  categoryId: guide.categoryId || 'panel',
  categoryLabel: guide.categoryLabel || getCategoryLabelById(guide.categoryId),
  title: String(guide.title || '').trim(),
  shortTitle: String(guide.shortTitle || guide.title || '').trim(),
  description: String(guide.description || '').trim(),
  coverImage: String(guide.coverImage || '').trim(),
  youtubeUrl: String(guide.youtubeUrl || '').trim(),
  readTimeMinutes: Math.max(1, Number(guide.readTimeMinutes) || 3),
  updatedAt: String(guide.updatedAt || new Date().toISOString().slice(0, 10)),
  directAnswer: String(guide.directAnswer || '').trim(),
  diagnosticTable: Array.isArray(guide.diagnosticTable)
    ? guide.diagnosticTable
        .map((r) => ({
          symptom: String(r?.symptom || '').trim(),
          likelyCause: String(r?.likelyCause || '').trim(),
          recommendedAction: String(r?.recommendedAction || '').trim()
        }))
        .filter((r) => r.symptom || r.likelyCause || r.recommendedAction)
    : [],
  steps: Array.isArray(guide.steps)
    ? guide.steps
        .map((s) => ({
          title: String(s?.title || '').trim(),
          detail: String(s?.detail || '').trim()
        }))
        .filter((s) => s.title || s.detail)
    : [],
  faqs: Array.isArray(guide.faqs)
    ? guide.faqs
        .map((f) => ({
          question: String(f?.question || '').trim(),
          answer: String(f?.answer || '').trim()
        }))
        .filter((f) => f.question && f.answer)
    : [],
  relatedCategoryPath: String(guide.relatedCategoryPath || '/categories').trim() || '/categories',
  relatedCategoryLabel: String(guide.relatedCategoryLabel || 'ดูหมวดหมู่อะไหล่ทั้งหมด').trim(),
  relatedBrandLinks: Array.isArray(guide.relatedBrandLinks)
    ? guide.relatedBrandLinks
        .map((b) => ({
          label: String(b?.label || '').trim(),
          path: String(b?.path || '').trim()
        }))
        .filter((b) => b.label && b.path)
    : [],
  relatedProductIds: Array.isArray(guide.relatedProductIds)
    ? guide.relatedProductIds.map((id) => String(id || '').trim()).filter(Boolean)
    : []
});

const sortGuidesNewestFirst = (list = []) =>
  [...list].sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));

export const officialGuidesService = {
  listGuides: async () => {
    const snap = await getDocs(collection(db, GUIDES_COLLECTION));
    const list = snap.docs.map((d) => ({
      ...toPublicBundleItem({ slug: d.id, ...d.data() }),
      updatedBy: d.data()?.updatedBy || ''
    }));
    return sortGuidesNewestFirst(list);
  },

  rebuildGuidesBundle: async (guidesList = null) => {
    let source = guidesList;
    if (!Array.isArray(source)) {
      source = await officialGuidesService.listGuides();
    }
    const published = sortGuidesNewestFirst(
      source
        .map(toPublicBundleItem)
        .filter((g) => g.slug && g.title && g.status === 'published')
    );

    const bundleRef = doc(db, CATALOGS_COLLECTION, BUNDLE_DOC_ID);
    await setDoc(bundleRef, {
      items: published,
      categories: GUIDE_CATEGORIES,
      count: published.length,
      seeded: true,
      generatedAt: new Date().toISOString(),
      updatedAt: serverTimestamp()
    });

    return { count: published.length };
  },

  saveGuide: async (guideData, actorEmail = '') => {
    const normalized = toPublicBundleItem({
      ...guideData,
      updatedAt: new Date().toISOString().slice(0, 10)
    });

    if (!normalized.slug) {
      throw new Error('กรุณาระบุ Slug ภาษาอังกฤษ (เช่น how-to-check-screen)');
    }
    if (!normalized.title) {
      throw new Error('กรุณาระบุหัวข้อบทความ');
    }
    if (!normalized.directAnswer) {
      throw new Error('กรุณาระบุคำตอบสรุปใน 30 วินาที (Direct Answer)');
    }

    const docRef = doc(db, GUIDES_COLLECTION, normalized.slug);
    await setDoc(
      docRef,
      {
        ...normalized,
        updatedBy: actorEmail || '',
        updatedAtServer: serverTimestamp()
      },
      { merge: true }
    );

    const bundleRes = await officialGuidesService.rebuildGuidesBundle();
    return { guide: normalized, bundleCount: bundleRes.count };
  },

  deleteGuide: async (slug) => {
    const cleanSlug = normalizeSlug(slug);
    if (!cleanSlug) throw new Error('ไม่พบ Slug ที่ต้องการลบ');
    await deleteDoc(doc(db, GUIDES_COLLECTION, cleanSlug));
    const bundleRes = await officialGuidesService.rebuildGuidesBundle();
    return { bundleCount: bundleRes.count };
  },

  seedExistingGuides: async (actorEmail = '') => {
    const snap = await getDocs(collection(db, GUIDES_COLLECTION));
    const existingIds = new Set(snap.docs.map((d) => d.id));

    const batch = writeBatch(db);
    let seededCount = 0;
    let skippedCount = 0;

    DEFAULT_SEED_GUIDES.forEach((guide) => {
      const normalized = toPublicBundleItem(guide);
      if (existingIds.has(normalized.slug)) {
        skippedCount += 1;
        return;
      }
      const ref = doc(db, GUIDES_COLLECTION, normalized.slug);
      batch.set(ref, {
        ...normalized,
        updatedBy: actorEmail || 'system-seed',
        updatedAtServer: serverTimestamp()
      });
      seededCount += 1;
    });

    if (seededCount > 0) {
      await batch.commit();
    }

    const bundleRes = await officialGuidesService.rebuildGuidesBundle();
    return { seededCount, skippedCount, bundleCount: bundleRes.count };
  }
};

export default officialGuidesService;
