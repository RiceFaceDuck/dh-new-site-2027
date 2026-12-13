import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { auth } from '../../../firebase/config';
import { freebieService } from '../../../firebase/freebieService';
import { categoryService } from '../../../firebase/categoryService';

const EMPTY_FORM_DATA = {
  id: null,
  title: '',
  itemName: '',
  qty: 1,
  distributionMode: 'per_bill',
  minSpend: '',
  minQty: '',
  maxPerBill: 1,
  customerType: 'ALL',
  applicableSkus: '',
  applicableTypes: '',
  startDate: '',
  endDate: '',
  quotaLimit: '',
  quotaUsed: 0
};

const formatPermissionError = (message) => {
  const lower = String(message || '').toLowerCase();
  if (lower.includes('permission') || lower.includes('insufficient')) {
    return 'เฉพาะผู้จัดการ/แอดมินเท่านั้นที่แก้ไขกฎของแถมได้';
  }
  return message || 'ไม่สามารถบันทึกข้อมูลได้ กรุณาลองใหม่';
};

export function useQuickFreebieRules({ isOpen, enabled, onChanged }) {
  const [rules, setRules] = useState([]);
  const [categories, setCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isRuleFormOpen, setIsRuleFormOpen] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM_DATA);

  const loadAll = useCallback(async () => {
    setIsLoading(true);
    try {
      const [allRules, allCats] = await Promise.all([
        freebieService.getAllFreebies(),
        categoryService.getAllCategories()
      ]);
      setRules(Array.isArray(allRules) ? allRules : []);
      const activeCats = Array.isArray(allCats)
        ? allCats.filter((c) => c.isActive !== false && c.type)
        : [];
      setCategories(activeCats);
    } catch (err) {
      console.warn('[QuickFreebieRules] Load warning:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen && enabled) {
      loadAll();
    }
  }, [isOpen, enabled, loadAll]);

  const handleOpenRuleForm = useCallback((item = null) => {
    if (item) {
      setFormData({
        id: item.id,
        title: item.title || '',
        itemName: item.itemName || '',
        qty: item.qty || 1,
        distributionMode: item.distributionMode || 'per_bill',
        minSpend: item.minSpend || '',
        minQty: item.minQty || '',
        maxPerBill: item.maxPerBill || 1,
        customerType: item.customerType || 'ALL',
        applicableSkus: Array.isArray(item.applicableSkus) ? item.applicableSkus.join(', ') : '',
        applicableTypes: Array.isArray(item.applicableTypes) ? item.applicableTypes.join(', ') : '',
        startDate: item.startDate || '',
        endDate: item.endDate || '',
        quotaLimit: item.quotaLimit || '',
        quotaUsed: item.quotaUsed || 0
      });
    } else {
      setFormData(EMPTY_FORM_DATA);
    }
    setIsRuleFormOpen(true);
  }, []);

  const handleSaveRule = useCallback(
    async (e) => {
      e.preventDefault();
      if (!formData.title || !formData.itemName || !formData.qty) {
        toast.error('กรุณากรอกชื่อแคมเปญ รหัส SKU และจำนวนให้ครบถ้วน');
        return;
      }

      setIsSaving(true);
      try {
        const payload = {
          title: formData.title.trim(),
          itemName: formData.itemName.trim().toUpperCase(),
          qty: Math.max(1, Number(formData.qty) || 1),
          distributionMode: formData.distributionMode || 'per_bill',
          minSpend: Number(formData.minSpend) || 0,
          minQty: Number(formData.minQty) || 0,
          maxPerBill: Math.max(1, Number(formData.maxPerBill) || 1),
          customerType: formData.customerType || 'ALL',
          applicableSkus: formData.applicableSkus
            ? formData.applicableSkus.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean)
            : [],
          applicableTypes: formData.applicableTypes
            ? formData.applicableTypes.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean)
            : [],
          startDate: formData.startDate || null,
          endDate: formData.endDate || null,
          quotaLimit: formData.quotaLimit ? Number(formData.quotaLimit) : null
        };

        if (formData.id) {
          let logMsg = `แก้ไขกฎของแถม: ${payload.title}`;
          if (payload.quotaLimit) logMsg += ` (โควต้า ${payload.quotaLimit})`;
          await freebieService.updateFreebie(
            formData.id,
            { ...payload, deletedAt: null },
            auth.currentUser,
            logMsg
          );
          toast.success(`อัปเดตกฎ "${payload.title}" แล้ว`);
        } else {
          await freebieService.createFreebie(payload, auth.currentUser);
          toast.success(`สร้างกฎ "${payload.title}" แล้ว`);
        }

        setIsRuleFormOpen(false);
        await loadAll();
        await onChanged?.();
      } catch (err) {
        console.error('[QuickFreebieRules] Save error:', err);
        toast.error(formatPermissionError(err?.message));
      } finally {
        setIsSaving(false);
      }
    },
    [formData, loadAll, onChanged]
  );

  const handleToggleRule = useCallback(
    async (item) => {
      setIsSaving(true);
      try {
        const nextActive = !item.isActive;
        const actionName = nextActive ? 'เปิดการใช้งาน' : 'ปิดการใช้งาน';
        const logMsg = `${actionName}กฎของแถม: ${item.title}`;
        const updates = { isActive: nextActive };
        if (nextActive) updates.deletedAt = null;
        await freebieService.updateFreebie(item.id, updates, auth.currentUser, logMsg);
        toast.success(`${actionName} "${item.title}" แล้ว`);
        await loadAll();
        await onChanged?.();
      } catch (err) {
        toast.error(formatPermissionError(err?.message));
      } finally {
        setIsSaving(false);
      }
    },
    [loadAll, onChanged]
  );

  const handleDeleteRule = useCallback(
    async (item) => {
      if (item.deletedAt) {
        if (!window.confirm(`ลบถาวร: ยืนยันการลบกฎของแถม "${item.title}" ออกจากฐานข้อมูลถาวร?`)) return;
      } else {
        if (!window.confirm(`ยืนยันการลบกฎของแถม "${item.title}" ชั่วคราว?\n(สามารถกดลบซ้ำอีกครั้งเพื่อลบถาวรได้)`)) return;
      }

      setIsSaving(true);
      try {
        if (item.deletedAt) {
          await freebieService.hardDeleteFreebie(item.id, item.title, auth.currentUser);
          toast.success(`ลบกฎ "${item.title}" ถาวรแล้ว`);
        } else {
          await freebieService.deleteFreebie(item.id, item.title, auth.currentUser);
          toast.success(`ปิดและลบกฎ "${item.title}" ชั่วคราวแล้ว`);
        }
        await loadAll();
        await onChanged?.();
      } catch (err) {
        toast.error(formatPermissionError(err?.message));
      } finally {
        setIsSaving(false);
      }
    },
    [loadAll, onChanged]
  );

  return {
    rules,
    categories,
    isLoading,
    isSaving,
    isRuleFormOpen,
    setIsRuleFormOpen,
    formData,
    setFormData,
    handleOpenRuleForm,
    handleSaveRule,
    handleToggleRule,
    handleDeleteRule
  };
}
