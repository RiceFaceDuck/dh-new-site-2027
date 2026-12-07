import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { shippingService } from '../../../firebase/shippingService';

const formatPermissionError = (message) => {
  const lower = String(message || '').toLowerCase();
  if (lower.includes('permission') || lower.includes('insufficient')) {
    return 'เฉพาะผู้จัดการ/แอดมินเท่านั้นที่แก้ไขกฎค่าขนส่งได้';
  }
  return message || 'ไม่สามารถบันทึกข้อมูลได้ กรุณาลองใหม่';
};

export function useQuickShippingRules({ isOpen, currentUserUid, onChanged }) {
  const [rules, setRules] = useState([]);
  const [defaultFee, setDefaultFee] = useState(60);
  const [isSaving, setIsSaving] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [allRules, cfg] = await Promise.all([
        shippingService.getShippingRules(),
        shippingService.getShippingConfig()
      ]);
      setRules(Array.isArray(allRules) ? allRules : []);
      const parsed = Number(cfg?.defaultShippingFee);
      setDefaultFee(Number.isFinite(parsed) && parsed >= 0 ? parsed : 60);
    } catch (err) {
      console.warn('[QuickShippingRules] Load warning:', err);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      loadAll();
    }
  }, [isOpen, loadAll]);

  const handleSaveDefaultFee = useCallback(
    async (newFee) => {
      setIsSaving(true);
      try {
        const res = await shippingService.updateShippingConfig(
          { defaultShippingFee: newFee },
          currentUserUid
        );
        if (!res?.success) {
          toast.error(formatPermissionError(res?.message));
          return;
        }
        setDefaultFee(newFee);
        toast.success(`บันทึกค่าส่งเริ่มต้น ${newFee} บาท แล้ว`);
        await onChanged?.();
      } finally {
        setIsSaving(false);
      }
    },
    [currentUserUid, onChanged]
  );

  const handleAddRule = useCallback(
    async (ruleData) => {
      setIsSaving(true);
      try {
        const res = await shippingService.addShippingRule(ruleData, currentUserUid);
        if (!res?.success) {
          toast.error(formatPermissionError(res?.message));
          return;
        }
        toast.success('เพิ่มกฎค่าขนส่งใหม่แล้ว');
        await loadAll();
        await onChanged?.();
      } finally {
        setIsSaving(false);
      }
    },
    [currentUserUid, loadAll, onChanged]
  );

  const handleToggleRule = useCallback(
    async (rule) => {
      setIsSaving(true);
      try {
        const desc = `${rule.company || ''} (${rule.matchType === 'sku' ? rule.sku : rule.productType || 'All'})`;
        const res = await shippingService.toggleShippingRuleActive(
          rule.id,
          rule.isActive,
          desc,
          currentUserUid
        );
        if (!res?.success) {
          toast.error(formatPermissionError(res?.message));
          return;
        }
        await loadAll();
        await onChanged?.();
      } finally {
        setIsSaving(false);
      }
    },
    [currentUserUid, loadAll, onChanged]
  );

  const handleDeleteRule = useCallback(
    async (ruleId) => {
      setIsSaving(true);
      try {
        const target = rules.find((r) => r.id === ruleId);
        const desc = target
          ? `${target.company || ''} (${target.matchType === 'sku' ? target.sku : target.productType || 'All'})`
          : ruleId;
        const res = await shippingService.deleteShippingRule(ruleId, desc, currentUserUid);
        if (!res?.success) {
          toast.error(formatPermissionError(res?.message));
          return;
        }
        toast.success('ลบกฎค่าขนส่งแล้ว');
        await loadAll();
        await onChanged?.();
      } finally {
        setIsSaving(false);
      }
    },
    [currentUserUid, loadAll, onChanged, rules]
  );

  return {
    rules,
    defaultFee,
    isSaving,
    handleSaveDefaultFee,
    handleAddRule,
    handleToggleRule,
    handleDeleteRule
  };
}
