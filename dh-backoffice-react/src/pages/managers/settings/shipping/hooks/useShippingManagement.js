import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { auth } from '../../../../../firebase/config';
import { shippingService } from '../../../../../firebase/shippingService';
import { categoryService } from '../../../../../firebase/categoryService';

export function useShippingManagement() {
  const [rules, setRules] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [editingRuleId, setEditingRuleId] = useState(null);
  
  const initialForm = {
    ruleType: 'shipping',
    company: 'KEX (Kerry Express)',
    customCompany: '',
    productType: 'All',
    matchType: 'category',
    sku: '',
    minQty: 1,
    maxQty: 9999,
    shippingFee: 50,
    isActive: true,
    conditions: [] // สำหรับเก็บเงื่อนไขย่อยกรณี Combo Rule
  };

  const [form, setForm] = useState(initialForm);
  const [defaultShippingFee, setDefaultShippingFee] = useState(60);
  const [isSavingDefaultFee, setIsSavingDefaultFee] = useState(false);

  const fetchRules = useCallback(async () => {
    setLoading(true);
    try {
      const [rulesData, configData] = await Promise.all([
        shippingService.getShippingRules(),
        shippingService.getShippingConfig()
      ]);
      setRules(rulesData);
      if (configData && configData.defaultShippingFee !== undefined) {
        const parsedFee = Number(configData.defaultShippingFee);
        setDefaultShippingFee(Number.isFinite(parsedFee) && parsedFee >= 0 ? parsedFee : 60);
      }
    } catch (e) {
      console.error("🔥 Error:", e);
      toast.error("โหลดข้อมูลเงื่อนไขจัดส่งผิดพลาด");
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchCategories = useCallback(async () => {
    try {
      const data = await categoryService.getAllCategories();
      const activeList = data.filter(c => c.isActive !== false);
      setCategories(activeList);
    } catch (e) {
      console.warn("⚠️ Could not load categories for shipping:", e);
    }
  }, []);

  useEffect(() => {
    fetchRules();
    fetchCategories();
  }, [fetchRules, fetchCategories]);

  // --- ฟังก์ชันสำหรับจัดการเงื่อนไขย่อย (Sub-conditions) ใน Combo Rules ---
  const handleAddCondition = () => {
    setForm(prev => ({
      ...prev,
      conditions: [
        ...(prev.conditions || []),
        { type: 'category', value: 'All', minQty: 1, maxQty: 9999 }
      ]
    }));
  };

  const handleRemoveCondition = (index) => {
    setForm(prev => ({
      ...prev,
      conditions: (prev.conditions || []).filter((_, i) => i !== index)
    }));
  };

  const handleConditionChange = (index, field, value) => {
    setForm(prev => {
      const newConds = [...(prev.conditions || [])];
      newConds[index] = { ...newConds[index], [field]: value };
      return { ...prev, conditions: newConds };
    });
  };

  // --- เริ่มโหมดแก้ไขเงื่อนไข (Edit Mode) ---
  const handleEditRule = (rule) => {
    setEditingRuleId(rule.id);
    const standardCompanies = [
      'KEX (Kerry Express)',
      'Kerry Express',
      'Flash Express',
      'J&T Express',
      'SPX Express',
      'ไปรษณีย์ไทย (EMS)',
      'EMS',
      'Lalamove',
      'ผู้ขายจัดส่งเอง'
    ];

    const isCustom = rule.ruleType === 'shipping' && !standardCompanies.includes(rule.company);

    setForm({
      ruleType: rule.ruleType || 'shipping',
      company: isCustom ? 'อื่นๆ' : (rule.company === 'Kerry Express' ? 'KEX (Kerry Express)' : rule.company || 'KEX (Kerry Express)'),
      customCompany: isCustom ? rule.company : '',
      productType: rule.productType || 'All',
      matchType: rule.matchType || 'category',
      sku: rule.sku || '',
      minQty: rule.minQty ?? 1,
      maxQty: rule.maxQty ?? 9999,
      shippingFee: rule.shippingFee ?? 50,
      isActive: rule.isActive ?? true,
      conditions: Array.isArray(rule.conditions) ? rule.conditions : []
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });
    toast('เข้าสู่โหมดแก้ไขเงื่อนไข', { icon: '✏️' });
  };

  // --- ยกเลิกโหมดแก้ไข ---
  const handleCancelEdit = () => {
    setEditingRuleId(null);
    setForm(initialForm);
  };

  const handleSaveRule = async (e) => {
    e.preventDefault();
    
    const min = Number(form.minQty);
    const max = Number(form.maxQty);
    const feeNum = Number(form.shippingFee);
    if (!Number.isFinite(feeNum) || feeNum < 0) {
      return toast.error("กรุณาระบุค่าจัดส่ง/ค่าประกันเป็นตัวเลข 0 ขึ้นไป");
    }
    if (form.matchType !== 'combo' && min > max) {
      return toast.error("จำนวนต่ำสุดต้องไม่มากกว่าจำนวนสูงสุด");
    }

    // --- Validation เช็คความถูกต้องข้อมูล ---
    if (form.ruleType === 'shipping') {
      if (form.company === 'อื่นๆ' && !form.customCompany?.trim()) {
        return toast.error("กรุณาระบุชื่อบริษัทขนส่งอื่น");
      }
      if (form.matchType === 'sku' && !form.sku?.trim()) {
        return toast.error("กรุณาระบุรหัส SKU ที่จะบังคับใช้");
      }
      if (form.matchType === 'combo') {
        const conds = form.conditions || [];
        if (conds.length === 0) {
          return toast.error("กรุณาเพิ่มเงื่อนไขย่อยอย่างน้อย 1 รายการ");
        }
        for (let i = 0; i < conds.length; i++) {
          const cond = conds[i];
          if (cond.type === 'sku' && !cond.value?.trim()) {
            return toast.error(`เงื่อนไขย่อยที่ ${i + 1}: กรุณากรอกรหัส SKU`);
          }
          if (Number(cond.minQty) > Number(cond.maxQty)) {
            return toast.error(`เงื่อนไขย่อยที่ ${i + 1}: จำนวนต่ำสุดต้องไม่มากกว่าจำนวนสูงสุด`);
          }
        }
      }
    } else if (form.ruleType === 'insurance') {
      if (form.matchType === 'sku' && !form.sku?.trim()) {
        return toast.error("กรุณาระบุรหัส SKU ที่จะบังคับใช้");
      }
    }

    setIsProcessing(true);
    const uid = auth.currentUser?.uid;

    // --- เตรียมข้อมูลสำหรับบันทึก ---
    const submissionData = {
      ruleType: form.ruleType,
      company: form.ruleType === 'insurance' ? 'ประกันภัยจัดส่ง' : (form.company === 'อื่นๆ' ? form.customCompany.trim() : form.company),
      productType: form.ruleType === 'shipping' && form.matchType === 'category' ? form.productType : 'All',
      matchType: form.matchType,
      sku: form.matchType === 'sku' ? form.sku.trim().toUpperCase() : '',
      minQty: form.matchType === 'combo' ? 0 : min,
      maxQty: form.matchType === 'combo' ? 0 : max,
      shippingFee: Number(form.shippingFee),
      isActive: form.isActive,
      conditions: form.matchType === 'combo' ? (form.conditions || []).map(c => ({
        type: c.type,
        value: c.type === 'sku' ? c.value.trim().toUpperCase() : c.value,
        minQty: Number(c.minQty),
        maxQty: Number(c.maxQty)
      })) : []
    };

    try {
      let res;
      if (editingRuleId) {
        res = await shippingService.updateShippingRule(editingRuleId, submissionData, uid);
        if (res.success) {
          toast.success('อัปเดตเงื่อนไขสำเร็จ');
          setEditingRuleId(null);
        }
      } else {
        res = await shippingService.addShippingRule(submissionData, uid);
        if (res.success) {
          toast.success('บันทึกเงื่อนไขสำเร็จ');
        }
      }

      if (res.success) {
        fetchRules();
        setForm(initialForm);
      } else {
        throw new Error(res.message);
      }
    } catch (error) {
      console.error("🔥 Error:", error);
      toast.error("เกิดข้อผิดพลาดในการบันทึก: " + error.message);
    } finally {
      setIsProcessing(false);
    }
  };

  const toggleActive = async (rule) => {
    const uid = auth.currentUser?.uid;
    try {
      const isInsurance = rule.ruleType === 'insurance';
      const desc = isInsurance 
        ? `ประกันภัย (${rule.matchType === 'sku' ? `SKU ${rule.sku}` : 'ทุกสินค้า'})`
        : `ขนส่ง ${rule.company} (${rule.matchType === 'sku' ? `SKU ${rule.sku}` : (rule.matchType === 'combo' ? 'เงื่อนไขผสม' : rule.productType)})`;
      await shippingService.toggleShippingRuleActive(rule.id, rule.isActive, desc, uid);
      toast.success(rule.isActive ? 'ปิดการใช้งานเงื่อนไขแล้ว' : 'เปิดใช้งานเงื่อนไขแล้ว');
      fetchRules();
    } catch (error) {
      console.error("🔥 Error:", error);
      toast.error("อัปเดตสถานะล้มเหลว");
    }
  };

  const deleteRule = async (rule) => {
    if (!window.confirm("ยืนยันการลบเงื่อนไขนี้อย่างถาวร?")) return;
    const uid = auth.currentUser?.uid;
    try {
      const isInsurance = rule.ruleType === 'insurance';
      const desc = isInsurance 
        ? `ประกันภัย (${rule.matchType === 'sku' ? `SKU ${rule.sku}` : 'ทุกสินค้า'} ${rule.minQty}-${rule.maxQty} ชิ้น)`
        : `ขนส่ง ${rule.company} (${rule.matchType === 'sku' ? `SKU ${rule.sku}` : (rule.matchType === 'combo' ? 'เงื่อนไขผสม' : rule.productType)} ${rule.minQty}-${rule.maxQty} ชิ้น)`;
      await shippingService.deleteShippingRule(rule.id, desc, uid);
      if (editingRuleId === rule.id) {
        handleCancelEdit();
      }
      toast.success("ลบเงื่อนไขเรียบร้อยแล้ว");
      fetchRules();
    } catch (e) {
      console.error("🔥 Error:", e);
      toast.error("ลบล้มเหลว");
    }
  };

  const handleSaveDefaultFee = async (feeValue) => {
    setIsSavingDefaultFee(true);
    const uid = auth.currentUser?.uid;
    const numFee = Number(feeValue);
    if (isNaN(numFee) || numFee < 0) {
      toast.error("กรุณาระบุค่าจัดส่งเป็นตัวเลขที่ถูกต้อง (0 ขึ้นไป)");
      setIsSavingDefaultFee(false);
      return;
    }
    try {
      const res = await shippingService.updateShippingConfig({ defaultShippingFee: numFee }, uid);
      if (res.success) {
        setDefaultShippingFee(numFee);
        toast.success(`บันทึกค่าจัดส่งเริ่มต้น ${numFee} บาท เรียบร้อยแล้ว`);
      } else {
        toast.error("บันทึกค่าจัดส่งเริ่มต้นไม่สำเร็จ: " + res.message);
      }
    } catch (e) {
      toast.error("เกิดข้อผิดพลาด: " + e.message);
    } finally {
      setIsSavingDefaultFee(false);
    }
  };

  const [isSeedingBaseline, setIsSeedingBaseline] = useState(false);

  const handleSeedBaselineRules = async () => {
    if (!window.confirm('ยืนยันเพิ่มเรทค่าจัดส่งพื้นฐาน KEX (Kerry Express) จำนวน 24 เงื่อนไข + ตั้งค่า Default 60 บาท?')) {
      return;
    }
    setIsSeedingBaseline(true);
    const uid = auth.currentUser?.uid;

    // Resolve exact category name casing from live Firestore categories list
    const resolveLiveCategory = (fallbackKey, aliases = []) => {
      const candidates = [fallbackKey, ...aliases].map((s) => s.toLowerCase());
      const matched = (categories || []).find((c) => {
        const val = String(typeof c === 'object' ? (c.type || c.name || '') : c).trim().toLowerCase();
        return candidates.includes(val);
      });
      if (!matched) return fallbackKey;
      return typeof matched === 'object' ? (matched.type || matched.name || fallbackKey) : String(matched);
    };

    const panelCat = resolveLiveCategory('panel', ['screen', 'หน้าจอ']);
    const adapterCat = resolveLiveCategory('adapter', ['สายชาร์จ']);
    const keyboardCat = resolveLiveCategory('keyboard', ['คีย์บอร์ด']);
    const coolingCat = resolveLiveCategory('cooling', ['fan', 'cooling fan', 'พัดลม']);
    const speakerCat = resolveLiveCategory('built in audio', ['speaker', 'audio', 'ลำโพง']);
    const cableCat = resolveLiveCategory('cable', ['สายแพร']);
    const hingeCat = resolveLiveCategory('hinge', ['ขาจอ', 'บานพับ']);

    const baselineSpecs = [
      // หน้าจอ: กล่องละไม่เกิน 4 ตัว
      { productType: panelCat, minQty: 1, maxQty: 4, shippingFee: 60 },
      { productType: panelCat, minQty: 5, maxQty: 8, shippingFee: 120 },
      { productType: panelCat, minQty: 9, maxQty: 12, shippingFee: 180 },
      { productType: panelCat, minQty: 13, maxQty: 16, shippingFee: 240 },
      { productType: panelCat, minQty: 17, maxQty: 20, shippingFee: 300 },
      // สายชาร์จ (Adapter)
      { productType: adapterCat, minQty: 1, maxQty: 2, shippingFee: 60 },
      { productType: adapterCat, minQty: 3, maxQty: 5, shippingFee: 90 },
      { productType: adapterCat, minQty: 6, maxQty: 10, shippingFee: 140 },
      { productType: adapterCat, minQty: 11, maxQty: 20, shippingFee: 220 },
      // คีย์บอร์ด
      { productType: keyboardCat, minQty: 1, maxQty: 4, shippingFee: 60 },
      { productType: keyboardCat, minQty: 5, maxQty: 10, shippingFee: 90 },
      { productType: keyboardCat, minQty: 11, maxQty: 20, shippingFee: 140 },
      // อะไหล่ชิ้นเล็ก: พัดลม, ลำโพง, สายแพร, ขาจอ
      ...[coolingCat, speakerCat, cableCat, hingeCat].flatMap((cat) => [
        { productType: cat, minQty: 1, maxQty: 3, shippingFee: 40 },
        { productType: cat, minQty: 4, maxQty: 8, shippingFee: 60 },
        { productType: cat, minQty: 9, maxQty: 20, shippingFee: 90 }
      ])
    ];

    try {
      await shippingService.updateShippingConfig({ defaultShippingFee: 60 }, uid);
      setDefaultShippingFee(60);

      let addedCount = 0;
      for (const spec of baselineSpecs) {
        const exists = rules.some(
          (r) =>
            r.ruleType === 'shipping' &&
            r.matchType === 'category' &&
            r.company === 'KEX (Kerry Express)' &&
            String(r.productType || '').toLowerCase() === String(spec.productType).toLowerCase() &&
            Number(r.minQty) === spec.minQty &&
            Number(r.maxQty) === spec.maxQty
        );
        if (exists) continue;

        const res = await shippingService.addShippingRule(
          {
            ruleType: 'shipping',
            company: 'KEX (Kerry Express)',
            productType: spec.productType,
            matchType: 'category',
            sku: '',
            minQty: spec.minQty,
            maxQty: spec.maxQty,
            shippingFee: spec.shippingFee,
            isActive: true,
            conditions: []
          },
          uid
        );
        if (res.success) addedCount += 1;
      }

      toast.success(`ติดตั้งเรทพื้นฐานเรียบร้อยแล้ว (${addedCount} เงื่อนไข)`);
      await fetchRules();
    } catch (e) {
      console.error('🔥 Error seeding baseline shipping rules:', e);
      toast.error('ติดตั้งเรทพื้นฐานไม่สำเร็จ: ' + e.message);
    } finally {
      setIsSeedingBaseline(false);
    }
  };

  return {
    rules,
    categories,
    loading,
    form,
    setForm,
    isProcessing,
    editingRuleId,
    handleSaveRule,
    handleEditRule,
    handleCancelEdit,
    toggleActive,
    deleteRule,
    handleAddCondition,
    handleRemoveCondition,
    handleConditionChange,
    defaultShippingFee,
    setDefaultShippingFee,
    isSavingDefaultFee,
    handleSaveDefaultFee,
    isSeedingBaseline,
    handleSeedBaselineRules
  };
}
