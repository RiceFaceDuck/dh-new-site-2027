import { doc, getDoc } from 'firebase/firestore';
import { db } from './config';
import {
  safeJsonParse,
  INFO_HELP_SLUGS,
  DEFAULT_INFO_HELP_PAGES,
  getDefaultInfoHelpConfig
} from 'dh-shared';
import { getCollectionPath } from 'dh-shared/src/firebase/pathUtils';

const INFO_HELP_DOC = 'info_help_pages';
const CACHE_KEY = 'dh_info_help_pages_cache_v1';
const CACHE_EXPIRY_MS = 15 * 60 * 1000; // 15 นาที

const mergeWithDefaults = (raw = {}) => {
  const base = getDefaultInfoHelpConfig();
  const pages = {};

  INFO_HELP_SLUGS.forEach((slug) => {
    const defPage = DEFAULT_INFO_HELP_PAGES[slug];
    const incoming = raw?.pages?.[slug] || {};
    pages[slug] = {
      ...defPage,
      ...incoming,
      slug,
      noticeBox: {
        ...defPage.noticeBox,
        ...(incoming.noticeBox || {})
      },
      highlights: Array.isArray(incoming.highlights) ? incoming.highlights : defPage.highlights,
      sections: Array.isArray(incoming.sections) ? incoming.sections : defPage.sections,
      faqs: Array.isArray(incoming.faqs) ? incoming.faqs : defPage.faqs,
      cta: {
        ...defPage.cta,
        ...(incoming.cta || {})
      }
    };
  });

  return {
    ...base,
    ...raw,
    pages
  };
};

export const infoHelpClientService = {
  getInfoHelpConfig: async (forceRefresh = false) => {
    if (!forceRefresh) {
      try {
        const cached = sessionStorage.getItem(CACHE_KEY);
        if (cached) {
          const parsed = safeJsonParse(cached);
          if (parsed?.data && Date.now() - parsed.timestamp < CACHE_EXPIRY_MS) {
            return parsed.data;
          }
        }
      } catch (e) {
        console.warn('Failed to read info-help cache:', e);
      }
    }

    try {
      const ref = doc(db, getCollectionPath('settings'), INFO_HELP_DOC);
      const snap = await getDoc(ref);
      const merged = snap.exists() ? mergeWithDefaults(snap.data()) : getDefaultInfoHelpConfig();

      try {
        sessionStorage.setItem(
          CACHE_KEY,
          JSON.stringify({ data: merged, timestamp: Date.now() })
        );
      } catch {}

      return merged;
    } catch (error) {
      console.error('🔥 Error fetching info_help_pages:', error);
      return getDefaultInfoHelpConfig();
    }
  }
};

export default infoHelpClientService;
