import { doc, getDoc, writeBatch, serverTimestamp } from 'firebase/firestore';
import { db } from './config';
import { getCollectionPath } from 'dh-shared/src/firebase/pathUtils';
import {
  INFO_HELP_SLUGS,
  InfoHelpConfigSchema,
  DEFAULT_INFO_HELP_PAGES,
  DEFAULT_INFO_HELP_CONFIG,
  getDefaultInfoHelpConfig,
  buildSupportLinksFromInfoHelp
} from 'dh-shared';

const INFO_HELP_DOC = 'info_help_pages';
const STOREFRONT_DOC = 'storefront_config';
const FOOTER_DOC = 'footer_config';

export const normalizeInfoHelpConfig = (raw = {}) => {
  const base = getDefaultInfoHelpConfig();
  const normalizedPages = {};

  INFO_HELP_SLUGS.forEach((slug) => {
    const defPage = DEFAULT_INFO_HELP_PAGES[slug];
    const incoming = raw?.pages?.[slug] || {};
    normalizedPages[slug] = {
      ...defPage,
      ...incoming,
      slug,
      noticeBox: {
        ...defPage.noticeBox,
        ...(incoming.noticeBox || {})
      },
      highlights: Array.isArray(incoming.highlights) ? incoming.highlights : defPage.highlights,
      sections: Array.isArray(incoming.sections)
        ? incoming.sections.map((sec, i) => ({
            id: sec?.id || `${slug}-sec-${i + 1}`,
            heading: sec?.heading || '',
            body: sec?.body || '',
            bullets: Array.isArray(sec?.bullets) ? sec.bullets : []
          }))
        : defPage.sections,
      faqs: Array.isArray(incoming.faqs) ? incoming.faqs : defPage.faqs,
      cta: {
        ...defPage.cta,
        ...(incoming.cta || {})
      }
    };
  });

  return {
    version: raw?.version || base.version,
    syncToFooter: raw?.syncToFooter !== false,
    pages: normalizedPages
  };
};

export const infoHelpSettingsService = {
  getConfig: async () => {
    try {
      const ref = doc(db, getCollectionPath('settings'), INFO_HELP_DOC);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        return normalizeInfoHelpConfig(snap.data());
      }
      return getDefaultInfoHelpConfig();
    } catch (error) {
      console.error('🔥 Error fetching info_help_pages config:', error);
      return getDefaultInfoHelpConfig();
    }
  },

  updateConfig: async (configData) => {
    const normalized = normalizeInfoHelpConfig(configData);
    const validated = InfoHelpConfigSchema.parse(normalized);

    const batch = writeBatch(db);
    const settingsCol = getCollectionPath('settings');

    const infoRef = doc(db, settingsCol, INFO_HELP_DOC);
    batch.set(
      infoRef,
      {
        ...validated,
        updatedAt: serverTimestamp()
      },
      { merge: true }
    );

    if (validated.syncToFooter) {
      const nextSupportLinks = buildSupportLinksFromInfoHelp(validated);
      const storefrontRef = doc(db, settingsCol, STOREFRONT_DOC);
      const footerRef = doc(db, settingsCol, FOOTER_DOC);

      batch.set(
        storefrontRef,
        {
          footer: {
            supportLinks: nextSupportLinks
          },
          updatedAt: serverTimestamp()
        },
        { merge: true }
      );

      batch.set(
        footerRef,
        {
          supportLinks: nextSupportLinks,
          updatedAt: serverTimestamp()
        },
        { merge: true }
      );
    }

    await batch.commit();

    return {
      success: true,
      message: 'บันทึกข้อมูลหน้าข้อมูล & ช่วยเหลือเรียบร้อยแล้ว',
      data: validated
    };
  }
};

export { DEFAULT_INFO_HELP_CONFIG, DEFAULT_INFO_HELP_PAGES, INFO_HELP_SLUGS };
export default infoHelpSettingsService;
