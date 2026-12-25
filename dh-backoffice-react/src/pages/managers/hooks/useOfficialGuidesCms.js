import { useState, useEffect, useMemo, useCallback } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../../../contexts/AuthContext';
import officialGuidesService from '../../../firebase/officialGuidesService';
import {
  GUIDE_CATEGORIES,
  normalizeSlug,
  scanGuideForbiddenTerms,
  extractYouTubeVideoId
} from '../../../utils/guideCopyGuard';

const createEmptyGuide = () => ({
  slug: '',
  status: 'draft',
  categoryId: 'panel',
  categoryLabel: 'หน้าจอ & สายแพร',
  title: '',
  shortTitle: '',
  description: '',
  coverImage: '',
  youtubeUrl: '',
  readTimeMinutes: 3,
  updatedAt: new Date().toISOString().slice(0, 10),
  directAnswer: '',
  diagnosticTable: [{ symptom: '', likelyCause: '', recommendedAction: '' }],
  steps: [{ title: '', detail: '' }],
  faqs: [{ question: '', answer: '' }],
  relatedCategoryPath: '/category/panel',
  relatedCategoryLabel: 'เลือกดูอะไหล่ในหมวดนี้ทั้งหมด',
  relatedBrandLinks: [],
  relatedProductIds: []
});

export function useOfficialGuidesCms() {
  const { user } = useAuth();
  const [guides, setGuides] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const [selectedSlug, setSelectedSlug] = useState(null);
  const [isNew, setIsNew] = useState(false);
  const [formData, setFormData] = useState(createEmptyGuide);
  const [confirmDeleteSlug, setConfirmDeleteSlug] = useState(null);

  const loadGuides = useCallback(async () => {
    setIsLoading(true);
    try {
      const list = await officialGuidesService.listGuides();
      setGuides(list);
      if (list.length > 0) {
        setSelectedSlug((prev) => {
          if (prev && list.some((g) => g.slug === prev)) return prev;
          return list[0].slug;
        });
      }
    } catch (error) {
      console.error('Failed to load official guides:', error);
      toast.error('โหลดรายการบทความไม่สำเร็จ');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGuides();
  }, [loadGuides]);

  useEffect(() => {
    if (isNew) return;
    if (!selectedSlug) return;
    const found = guides.find((g) => g.slug === selectedSlug);
    if (found) {
      setFormData({
        ...createEmptyGuide(),
        ...found,
        diagnosticTable: found.diagnosticTable?.length ? found.diagnosticTable : [],
        steps: found.steps?.length ? found.steps : [],
        faqs: found.faqs?.length ? found.faqs : [],
        relatedBrandLinks: found.relatedBrandLinks?.length ? found.relatedBrandLinks : [],
        relatedProductIds: Array.isArray(found.relatedProductIds) ? found.relatedProductIds : []
      });
    }
  }, [selectedSlug, guides, isNew]);

  const filteredGuides = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return guides.filter((g) => {
      if (statusFilter !== 'all' && g.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && g.categoryId !== categoryFilter) return false;
      if (!q) return true;
      return (
        String(g.title || '').toLowerCase().includes(q) ||
        String(g.shortTitle || '').toLowerCase().includes(q) ||
        String(g.slug || '').toLowerCase().includes(q)
      );
    });
  }, [guides, searchQuery, statusFilter, categoryFilter]);

  const copyWarnings = useMemo(() => scanGuideForbiddenTerms(formData), [formData]);
  const youtubeVideoId = useMemo(
    () => extractYouTubeVideoId(formData.youtubeUrl),
    [formData.youtubeUrl]
  );

  const selectGuide = useCallback((guide) => {
    setIsNew(false);
    setConfirmDeleteSlug(null);
    setSelectedSlug(guide.slug);
  }, []);

  const startNewGuide = useCallback(() => {
    setIsNew(true);
    setSelectedSlug(null);
    setConfirmDeleteSlug(null);
    setFormData(createEmptyGuide());
  }, []);

  const updateField = useCallback((key, value) => {
    setFormData((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'categoryId') {
        const cat = GUIDE_CATEGORIES.find((c) => c.id === value && c.id !== 'all');
        if (cat) {
          next.categoryLabel = cat.label;
          if (!prev.relatedCategoryPath || prev.relatedCategoryPath.startsWith('/category/')) {
            next.relatedCategoryPath = `/category/${value}`;
          }
        }
      }
      if (key === 'slug' && isNew) {
        next.slug = normalizeSlug(value);
      }
      return next;
    });
  }, [isNew]);

  const updateArrayRow = useCallback((arrayKey, index, field, value) => {
    setFormData((prev) => {
      const arr = Array.isArray(prev[arrayKey]) ? [...prev[arrayKey]] : [];
      arr[index] = { ...(arr[index] || {}), [field]: value };
      return { ...prev, [arrayKey]: arr };
    });
  }, []);

  const addArrayRow = useCallback((arrayKey, template) => {
    setFormData((prev) => ({
      ...prev,
      [arrayKey]: [...(Array.isArray(prev[arrayKey]) ? prev[arrayKey] : []), { ...template }]
    }));
  }, []);

  const removeArrayRow = useCallback((arrayKey, index) => {
    setFormData((prev) => ({
      ...prev,
      [arrayKey]: (Array.isArray(prev[arrayKey]) ? prev[arrayKey] : []).filter((_, i) => i !== index)
    }));
  }, []);

  const handleSave = useCallback(
    async (overrideStatus = null) => {
      const payload = {
        ...formData,
        status: overrideStatus || formData.status || 'draft'
      };
      setIsSaving(true);
      try {
        const res = await officialGuidesService.saveGuide(payload, user?.email || '');
        toast.success(
          payload.status === 'published'
            ? `เผยแพร่บทความและซิงก์ Bundle (${res.bundleCount} เรื่อง) สำเร็จ`
            : `บันทึกฉบับร่างเรียบร้อยแล้ว`
        );
        setIsNew(false);
        setSelectedSlug(res.guide.slug);
        await loadGuides();
      } catch (error) {
        console.error('Save guide error:', error);
        toast.error(error?.message || 'บันทึกบทความไม่สำเร็จ');
      } finally {
        setIsSaving(false);
      }
    },
    [formData, user, loadGuides]
  );

  const handleTogglePublish = useCallback(
    async (guide) => {
      if (!guide?.slug) return;
      const nextStatus = guide.status === 'published' ? 'draft' : 'published';
      setIsSaving(true);
      try {
        const res = await officialGuidesService.saveGuide(
          { ...guide, status: nextStatus },
          user?.email || ''
        );
        toast.success(
          nextStatus === 'published'
            ? `เผยแพร่ "${guide.shortTitle || guide.slug}" แล้ว (${res.bundleCount} เรื่อง)`
            : `เปลี่ยนเป็นฉบับร่างแล้ว (${res.bundleCount} เรื่องเผยแพร่)`
        );
        await loadGuides();
      } catch (error) {
        console.error('Toggle publish error:', error);
        toast.error('เปลี่ยนสถานะไม่สำเร็จ');
      } finally {
        setIsSaving(false);
      }
    },
    [user, loadGuides]
  );

  const handleDelete = useCallback(
    async (slug) => {
      if (!slug) return;
      setIsDeleting(true);
      try {
        const res = await officialGuidesService.deleteGuide(slug);
        toast.success(`ลบบทความแล้ว (เหลือเผยแพร่ ${res.bundleCount} เรื่อง)`);
        setConfirmDeleteSlug(null);
        setSelectedSlug(null);
        setIsNew(false);
        await loadGuides();
      } catch (error) {
        console.error('Delete guide error:', error);
        toast.error('ลบบทความไม่สำเร็จ');
      } finally {
        setIsDeleting(false);
      }
    },
    [loadGuides]
  );

  const handleSeedDefaults = useCallback(async () => {
    setIsSeeding(true);
    try {
      const res = await officialGuidesService.seedExistingGuides(user?.email || '');
      toast.success(
        `นำเข้าบทความเริ่มต้น ${res.seededCount} เรื่อง (ข้ามที่มีอยู่ ${res.skippedCount} เรื่อง, เผยแพร่ ${res.bundleCount} เรื่อง)`
      );
      setIsNew(false);
      await loadGuides();
    } catch (error) {
      console.error('Seed guides error:', error);
      toast.error('Seed บทความเริ่มต้นไม่สำเร็จ');
    } finally {
      setIsSeeding(false);
    }
  }, [user, loadGuides]);

  const counts = useMemo(() => {
    const published = guides.filter((g) => g.status === 'published').length;
    return {
      total: guides.length,
      published,
      draft: guides.length - published
    };
  }, [guides]);

  return {
    guides,
    filteredGuides,
    counts,
    isLoading,
    isSaving,
    isSeeding,
    isDeleting,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    categoryFilter,
    setCategoryFilter,
    selectedSlug,
    isNew,
    formData,
    copyWarnings,
    youtubeVideoId,
    confirmDeleteSlug,
    setConfirmDeleteSlug,
    selectGuide,
    startNewGuide,
    updateField,
    updateArrayRow,
    addArrayRow,
    removeArrayRow,
    handleSave,
    handleTogglePublish,
    handleDelete,
    handleSeedDefaults
  };
}
