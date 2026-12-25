import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import { db } from './config';
import { safeJsonParse } from 'dh-shared';
import { getCollectionPath } from 'dh-shared/src/firebase/pathUtils';
import { CANONICAL_DEFAULT_FOOTER_CONFIG, CANONICAL_SUPPORT_LINKS } from 'dh-shared';

const FOOTER_DOC = 'footer_config';
const STOREFRONT_DOC = 'storefront_config';
const CACHE_KEY = 'dh_footer_config_cache_v5';
const CACHE_EXPIRY_MS = 60 * 60 * 1000; // 1 ชั่วโมง

const SUPPORT_KEYWORD_FALLBACKS = [
  { keywords: ['แสดงบริการ', 'สมัคร'], url: '/info/register-service' },
  { keywords: ['ป้ายโฆษณา', 'โฆษณา'], url: '/info/advertising' },
  { keywords: ['หลังการขาย'], url: '/info/after-sales' },
  { keywords: ['ข้อตกลง', 'เงื่อนไข'], url: '/info/service-terms' },
  { keywords: ['ศูนย์ช่วยเหลือ'], url: '/info/help-center' },
  { keywords: ['เกี่ยวกับ'], url: '/info/about-dh' }
];

const normalizeLabel = (text = '') =>
  String(text)
    .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, ' ')
    .replace(/[\s()]+/g, ' ')
    .trim()
    .toLowerCase();

const isValidSupportUrl = (url) => {
  if (!url || url === '#') return false;
  if (url.startsWith('/') && !url.startsWith('//')) return true;
  if (url.startsWith('http://') || url.startsWith('https://')) return true;
  return false;
};

const resolveLegacySupportLinks = (supportLinks) => {
  if (!Array.isArray(supportLinks) || supportLinks.length === 0) {
    return CANONICAL_SUPPORT_LINKS;
  }

  return supportLinks.map((item) => {
    const rawUrl = typeof item?.url === 'string' ? item.url.trim() : '';
    if (isValidSupportUrl(rawUrl)) {
      return item;
    }

    const labelNorm = normalizeLabel(item?.label);
    const matched = CANONICAL_SUPPORT_LINKS.find(
      (canonical) =>
        (item?.id && canonical.id === item.id) ||
        normalizeLabel(canonical.label) === labelNorm
    );

    if (matched) {
      return { ...item, url: matched.url };
    }

    const keywordMatch = SUPPORT_KEYWORD_FALLBACKS.find((entry) =>
      entry.keywords.some((kw) => labelNorm.includes(kw))
    );
    if (keywordMatch) {
      return { ...item, url: keywordMatch.url };
    }

    return item;
  });
};

const normalizeFooterConfig = (rawConfig) => {
  const merged = { ...CANONICAL_DEFAULT_FOOTER_CONFIG, ...(rawConfig || {}) };
  return {
    ...merged,
    supportLinks: resolveLegacySupportLinks(merged.supportLinks)
  };
};

export const footerClientService = {
  getFooterConfig: async () => {
    // 1. อ่านจาก Session Storage ก่อน เพื่อประหยัด Quota Read
    try {
      const cached = sessionStorage.getItem(CACHE_KEY);
      if (cached) {
        const parsedCache = safeJsonParse(cached);
        const isExpired = Date.now() - parsedCache?.timestamp > CACHE_EXPIRY_MS;
        
        if (!isExpired && parsedCache?.data) {
          return normalizeFooterConfig(parsedCache.data);
        }
      }
    } catch (e) {
      console.warn("Failed to read footer cache:", e);
    }

    // 2. ถ้าไม่มี Cache หรือ Cache หมดอายุ ให้ดึงจาก Firestore (Dual-Source Parity)
    try {
      let configData = null;

      // อ่านจาก storefront_config.footer ก่อนเพื่อให้ได้ข้อมูลล่าสุดตรงกับระบบรวมศูนย์
      const storefrontRef = doc(db, getCollectionPath('settings'), STOREFRONT_DOC);
      const storefrontSnap = await getDoc(storefrontRef);
      if (storefrontSnap.exists() && storefrontSnap.data()?.footer) {
        configData = normalizeFooterConfig(storefrontSnap.data().footer);
      } else {
        // Fallback ไปยัง footer_config doc
        const footerRef = doc(db, getCollectionPath('settings'), FOOTER_DOC);
        const footerSnap = await getDoc(footerRef);
        if (footerSnap.exists()) {
          configData = normalizeFooterConfig(footerSnap.data());
        }
      }

      if (!configData) {
        configData = normalizeFooterConfig(CANONICAL_DEFAULT_FOOTER_CONFIG);
      }

      // 3. เซฟลง Cache เพื่อใช้ในครั้งต่อไป
      try {
        sessionStorage.setItem(CACHE_KEY, JSON.stringify({
          data: configData,
          timestamp: Date.now()
        }));
      } catch (e) {
        console.warn("Failed to set footer cache:", e);
      }

      return configData;
    } catch (error) {
      console.error("🔥 Error fetching footer config:", error);
      return normalizeFooterConfig(CANONICAL_DEFAULT_FOOTER_CONFIG);
    }
  },

  /**
   * 🔄 Real-time Live Sync Listener for Storefront
   * Synchronizes footer changes instantly whenever updated in Backoffice
   */
  subscribeFooterConfig: (callback) => {
    try {
      const storefrontRef = doc(db, getCollectionPath('settings'), STOREFRONT_DOC);
      return onSnapshot(storefrontRef, (snap) => {
        if (snap.exists() && snap.data()?.footer) {
          const freshData = normalizeFooterConfig(snap.data().footer);
          try {
            sessionStorage.setItem(CACHE_KEY, JSON.stringify({
              data: freshData,
              timestamp: Date.now()
            }));
          } catch (e) {
            console.warn("Failed to update footer cache:", e);
          }
          callback(freshData);
        }
      }, (error) => {
        console.warn("⚠️ Real-time footer listener error:", error);
      });
    } catch (err) {
      console.warn("Failed to attach footer real-time listener:", err);
      return () => {};
    }
  }
};

export default footerClientService;
