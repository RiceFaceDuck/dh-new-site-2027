import { useState, useEffect, useMemo, useCallback } from 'react';
import toast from 'react-hot-toast';
import { auth } from '../../../firebase/config';
import { historyService } from '../../../firebase/historyService';
import {
  infoHelpSettingsService,
  normalizeInfoHelpConfig
} from '../../../firebase/infoHelpSettingsService';
import {
  INFO_HELP_SLUGS,
  DEFAULT_INFO_HELP_PAGES,
  getDefaultInfoHelpConfig,
  findForbiddenCopyTerms
} from 'dh-shared';

const cloneDeep = (obj) => {
  if (typeof structuredClone === 'function') {
    try {
      return structuredClone(obj);
    } catch {}
  }
  return JSON.parse(JSON.stringify(obj));
};

export function useInfoHelpSettings() {
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [changesDiff, setChangesDiff] = useState([]);

  const [config, setConfig] = useState(() => getDefaultInfoHelpConfig());
  const [originalConfig, setOriginalConfig] = useState(null);
  const [selectedSlug, setSelectedSlug] = useState(INFO_HELP_SLUGS[0]);
  const [viewMode, setViewMode] = useState('edit'); // 'edit' | 'preview' | 'split'
  const [previewDevice, setPreviewDevice] = useState('desktop'); // 'desktop' | 'mobile'

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setIsLoading(true);
      try {
        const data = await infoHelpSettingsService.getConfig();
        if (!mounted) return;
        const normalized = normalizeInfoHelpConfig(data);
        setConfig(normalized);
        setOriginalConfig(cloneDeep(normalized));
      } catch (err) {
        console.error('🔥 Failed to load info-help settings:', err);
        if (!mounted) return;
        const fallback = getDefaultInfoHelpConfig();
        setConfig(fallback);
        setOriginalConfig(cloneDeep(fallback));
      } finally {
        if (mounted) setIsLoading(false);
      }
    };
    load();
    return () => {
      mounted = false;
    };
  }, []);

  const currentPage = config.pages[selectedSlug] || DEFAULT_INFO_HELP_PAGES[selectedSlug];

  const dirtySlugs = useMemo(() => {
    if (!originalConfig) return new Set();
    const set = new Set();
    INFO_HELP_SLUGS.forEach((slug) => {
      if (JSON.stringify(config.pages[slug]) !== JSON.stringify(originalConfig.pages[slug])) {
        set.add(slug);
      }
    });
    return set;
  }, [config, originalConfig]);

  const hasUnsavedChanges = useMemo(() => {
    if (!originalConfig) return false;
    return (
      dirtySlugs.size > 0 ||
      config.syncToFooter !== originalConfig.syncToFooter
    );
  }, [config.syncToFooter, originalConfig, dirtySlugs]);

  const forbiddenWarningsBySlug = useMemo(() => {
    const map = {};
    INFO_HELP_SLUGS.forEach((slug) => {
      const found = findForbiddenCopyTerms(config.pages[slug]);
      if (found.length > 0) map[slug] = found;
    });
    return map;
  }, [config.pages]);

  const updateCurrentPage = useCallback(
    (updater) => {
      setConfig((prev) => {
        const page = prev.pages[selectedSlug] || DEFAULT_INFO_HELP_PAGES[selectedSlug];
        const nextPage = typeof updater === 'function' ? updater(page) : { ...page, ...updater };
        return {
          ...prev,
          pages: {
            ...prev.pages,
            [selectedSlug]: nextPage
          }
        };
      });
    },
    [selectedSlug]
  );

  const togglePageEnabled = useCallback((slug) => {
    setConfig((prev) => {
      const page = prev.pages[slug];
      if (!page) return prev;
      return {
        ...prev,
        pages: {
          ...prev.pages,
          [slug]: { ...page, enabled: !page.enabled }
        }
      };
    });
  }, []);

  const toggleSyncToFooter = useCallback(() => {
    setConfig((prev) => ({ ...prev, syncToFooter: !prev.syncToFooter }));
  }, []);

  const resetCurrentPageToDefault = useCallback(() => {
    const defPage = cloneDeep(DEFAULT_INFO_HELP_PAGES[selectedSlug]);
    setConfig((prev) => ({
      ...prev,
      pages: {
        ...prev.pages,
        [selectedSlug]: defPage
      }
    }));
    toast.success('คืนค่าเนื้อหาเบื้องต้นของหน้านี้แล้ว (อย่าลืมกดบันทึก)');
  }, [selectedSlug]);

  const buildDiff = useCallback(() => {
    const diffs = [];
    if (!originalConfig) return diffs;

    if (config.syncToFooter !== originalConfig.syncToFooter) {
      diffs.push({
        label: 'ซิงก์ลิงก์เข้าฟุตเตอร์หน้าบ้านอัตโนมัติ',
        oldVal: originalConfig.syncToFooter ? 'เปิด' : 'ปิด',
        newVal: config.syncToFooter ? 'เปิด' : 'ปิด'
      });
    }

    INFO_HELP_SLUGS.forEach((slug) => {
      const oldP = originalConfig.pages[slug];
      const newP = config.pages[slug];
      if (!oldP || !newP) return;

      const prefix = newP.footerLabel || slug;
      if (oldP.enabled !== newP.enabled) {
        diffs.push({
          label: `${prefix} (สถานะแสดงผล)`,
          oldVal: oldP.enabled ? 'เปิดใช้งาน' : 'ซ่อนไว้',
          newVal: newP.enabled ? 'เปิดใช้งาน' : 'ซ่อนไว้'
        });
      }
      if (oldP.footerLabel !== newP.footerLabel) {
        diffs.push({
          label: `${prefix} (ชื่อเมนูฟุตเตอร์)`,
          oldVal: oldP.footerLabel,
          newVal: newP.footerLabel
        });
      }
      if (oldP.title !== newP.title) {
        diffs.push({
          label: `${prefix} (หัวข้อหน้า)`,
          oldVal: oldP.title,
          newVal: newP.title
        });
      }
      if (
        oldP.subtitle !== newP.subtitle ||
        JSON.stringify(oldP.noticeBox) !== JSON.stringify(newP.noticeBox) ||
        JSON.stringify(oldP.highlights) !== JSON.stringify(newP.highlights) ||
        JSON.stringify(oldP.sections) !== JSON.stringify(newP.sections) ||
        JSON.stringify(oldP.faqs) !== JSON.stringify(newP.faqs) ||
        JSON.stringify(oldP.cta) !== JSON.stringify(newP.cta)
      ) {
        diffs.push({
          label: `${prefix} (รายละเอียดเนื้อหา/บล็อก)`,
          oldVal: 'เวอร์ชันก่อนหน้า',
          newVal: 'อัปเดตเนื้อหาใหม่'
        });
      }
    });

    return diffs;
  }, [config, originalConfig]);

  const handlePreSave = () => {
    const allForbidden = Object.entries(forbiddenWarningsBySlug);
    if (allForbidden.length > 0) {
      const summary = allForbidden
        .map(([slug, terms]) => `${config.pages[slug]?.footerLabel || slug}: ${terms.join(', ')}`)
        .join(' | ');
      toast.error(`พบคำที่ควรเลี่ยง (${summary}) กรุณาปรับถ้อยคำก่อนบันทึก`);
      return;
    }

    const diffs = buildDiff();
    if (diffs.length === 0) {
      diffs.push({
        label: 'ซิงก์ข้อมูลหน้าข้อมูล & ช่วยเหลือ',
        oldVal: 'สถานะปัจจุบัน',
        newVal: 'ยืนยันบันทึกและเผยแพร่'
      });
    }
    setChangesDiff(diffs);
    setSaveStatus(null);
    setErrorMessage('');
    setIsModalOpen(true);
  };

  const handleSave = async () => {
    setIsSaving(true);
    setSaveStatus(null);
    setErrorMessage('');
    try {
      const result = await infoHelpSettingsService.updateConfig(config);
      setConfig(result.data);
      setOriginalConfig(cloneDeep(result.data));
      setSaveStatus('success');

      try {
        await historyService.logAction({
          action: 'UPDATE_INFO_HELP_PAGES',
          module: 'settings',
          user: auth.currentUser?.email || 'manager',
          details: `อัปเดตหน้าข้อมูล & ช่วยเหลือ (${changesDiff.length} รายการ)`
        });
      } catch {}

      toast.success('บันทึกหน้าข้อมูล & ช่วยเหลือสำเร็จ');
    } catch (error) {
      console.error('🔥 Save info-help error:', error);
      setSaveStatus('error');
      setErrorMessage(error?.issues?.[0]?.message || error?.message || 'ไม่สามารถบันทึกข้อมูลได้');
    } finally {
      setIsSaving(false);
    }
  };

  return {
    isLoading,
    isSaving,
    isModalOpen,
    setIsModalOpen,
    saveStatus,
    errorMessage,
    changesDiff,
    config,
    currentPage,
    selectedSlug,
    setSelectedSlug,
    viewMode,
    setViewMode,
    previewDevice,
    setPreviewDevice,
    dirtySlugs,
    hasUnsavedChanges,
    forbiddenWarningsBySlug,
    updateCurrentPage,
    togglePageEnabled,
    toggleSyncToFooter,
    resetCurrentPageToDefault,
    handlePreSave,
    handleSave
  };
}
