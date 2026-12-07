import { useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { doc, getDoc } from 'firebase/firestore';
import { getCollectionPath } from 'dh-shared/src/firebase/pathUtils';
import { db } from '../../../firebase/config';
import { inventoryService } from '../../../firebase/inventoryService';
import { pricingService } from '../../../firebase/pricingService';

const DEFAULT_CATEGORIES = [
  'Other',
  'Adapter',
  'Battery',
  'Cable',
  'Cooling Fan',
  'Hinge',
  'Keyboard',
  'Screen'
];

export const normalizeSkuInput = (val) =>
  String(val || '')
    .trim()
    .toUpperCase()
    .replace(/[\\/\s]+/g, '-')
    .replace(/^-+|-+$/g, '');

const looksLikeSkuCode = (text) => {
  const s = String(text || '').trim();
  if (!s || s.length > 24 || /\s/.test(s)) return false;
  return /^[A-Za-z0-9._-]+$/.test(s);
};

export function useQuickCreateSku({
  isOpen,
  initialText = '',
  initialPrice = 0,
  initialQty = 1,
  existingProducts = [],
  onProductReady
}) {
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [wholesalePrice, setWholesalePrice] = useState('');
  const [retailPrice, setRetailPrice] = useState('');
  const [stockQuantity, setStockQuantity] = useState('1');
  const [category, setCategory] = useState('Other');

  const [isChecking, setIsChecking] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [pricingConfig, setPricingConfig] = useState(null);
  // null | { status: 'inactive' | 'active', product: object }
  const [duplicateState, setDuplicateState] = useState(null);
  const lastCheckedSkuRef = useRef('');

  const availableCategories = useMemo(() => {
    const set = new Set(DEFAULT_CATEGORIES);
    (existingProducts || []).forEach((p) => {
      const cat =
        typeof p?.category === 'object' && p.category !== null
          ? p.category.name || p.category.type || ''
          : String(p?.category || '').trim();
      if (cat) set.add(cat);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'th'));
  }, [existingProducts]);

  // 0-Read check against in-memory active catalog
  const activeCatalogMatch = useMemo(() => {
    const clean = normalizeSkuInput(sku);
    if (!clean) return null;
    return (
      (existingProducts || []).find(
        (p) => String(p?.sku || '').trim().toUpperCase() === clean
      ) || null
    );
  }, [sku, existingProducts]);

  useEffect(() => {
    if (!isOpen) return;
    const raw = String(initialText || '').trim();
    const isCode = looksLikeSkuCode(raw);
    setSku(isCode ? normalizeSkuInput(raw) : '');
    setName(isCode ? '' : raw);
    const numPrice = Number(initialPrice) > 0 ? String(Number(initialPrice)) : '';
    setWholesalePrice(numPrice);
    setRetailPrice('');
    setStockQuantity(String(Math.max(1, Number(initialQty) || 1)));
    setCategory('Other');
    setDuplicateState(null);
    lastCheckedSkuRef.current = '';
    pricingService.getPricingConfig().then(setPricingConfig).catch(() => {});
  }, [isOpen, initialText, initialPrice, initialQty]);

  const suggestedRetailPrice = useMemo(() => {
    const numW = Number(wholesalePrice);
    if (!pricingConfig || !Number.isFinite(numW) || numW <= 0) return 0;
    return pricingService.calculateRetailPrice(numW, category, pricingConfig).calculatedPrice;
  }, [wholesalePrice, category, pricingConfig]);

  const inspectSkuInFirestore = async (rawSku) => {
    const clean = normalizeSkuInput(rawSku);
    if (!clean) return null;

    // Fast path: already active in local cache (0 Read)
    const cachedActive = (existingProducts || []).find(
      (p) => String(p?.sku || '').trim().toUpperCase() === clean
    );
    if (cachedActive) {
      const state = { status: 'active', product: cachedActive };
      setDuplicateState(state);
      lastCheckedSkuRef.current = clean;
      return state;
    }

    setIsChecking(true);
    try {
      const docRef = doc(db, getCollectionPath('products'), clean);
      const snap = await getDoc(docRef);
      lastCheckedSkuRef.current = clean;

      if (!snap.exists()) {
        setDuplicateState(null);
        return null;
      }

      const data = { id: snap.id, sku: snap.id, ...snap.data() };
      if (data.isActive === false) {
        const state = { status: 'inactive', product: data };
        setDuplicateState(state);
        setName((prev) => prev.trim() || data.name || '');
        const existingWholesale = Number(data.Price ?? data.wholesalePrice ?? 0);
        const existingRetail = Number(data.retailPrice ?? existingWholesale);
        setWholesalePrice((prev) => (prev !== '' ? prev : String(existingWholesale)));
        setRetailPrice((prev) =>
          prev !== '' ? prev : existingRetail !== existingWholesale ? String(existingRetail) : ''
        );
        const existingStock = Number(data.stockQuantity ?? 0);
        setStockQuantity(String(Math.max(existingStock, Number(initialQty) || 1)));
        const existingCat =
          typeof data.category === 'object' && data.category !== null
            ? data.category.name || 'Other'
            : data.category || 'Other';
        setCategory(existingCat);
        return state;
      }

      const state = { status: 'active', product: data };
      setDuplicateState(state);
      return state;
    } catch (err) {
      console.error('[BillingV2] Check SKU error:', err);
      toast.error(`ตรวจสอบ SKU ไม่สำเร็จ: ${err.message || 'ลองใหม่อีกครั้ง'}`);
      return null;
    } finally {
      setIsChecking(false);
    }
  };

  const handleSkuChange = (val) => {
    const cleaned = val.toUpperCase();
    setSku(cleaned);
    if (normalizeSkuInput(cleaned) !== lastCheckedSkuRef.current) {
      setDuplicateState(null);
    }
  };

  const handleSkuBlur = () => {
    if (sku.trim() && normalizeSkuInput(sku) !== lastCheckedSkuRef.current) {
      inspectSkuInFirestore(sku);
    }
  };

  const handleUseExistingActive = (prod) => {
    if (!prod) return;
    toast.success(`ดึงสินค้า ${prod.sku} ลงรายการแล้ว`);
    onProductReady?.(prod);
  };

  const handleSubmit = async (e) => {
    e?.preventDefault?.();
    if (isSaving || isChecking) return;

    const cleanSku = normalizeSkuInput(sku);
    const cleanName = String(name || '').trim();
    const numWholesale = Math.max(0, Number(wholesalePrice) || 0);
    const hasManualRetail = retailPrice !== '' && retailPrice !== null && Number(retailPrice) > 0;
    let numRetail = 0;
    let isAutoCalc = true;
    if (hasManualRetail) {
      numRetail = Math.max(0, Number(retailPrice) || 0);
      isAutoCalc = false;
    } else if (numWholesale > 0) {
      const cfg = pricingConfig || (await pricingService.getPricingConfig().catch(() => null));
      numRetail = cfg
        ? pricingService.calculateRetailPrice(numWholesale, category, cfg).calculatedPrice
        : numWholesale;
      isAutoCalc = true;
    }
    const numStock = Math.max(0, parseInt(stockQuantity, 10) || 0);

    if (!cleanSku) {
      toast.error('กรุณากรอกรหัส SKU');
      return;
    }

    let currentDup = duplicateState;
    if (activeCatalogMatch) {
      currentDup = { status: 'active', product: activeCatalogMatch };
      setDuplicateState(currentDup);
    } else if (lastCheckedSkuRef.current !== cleanSku) {
      currentDup = await inspectSkuInFirestore(cleanSku);
      if (currentDup?.status === 'inactive') {
        toast('พบ SKU เดิมที่ปิดการขายอยู่ — ตรวจสอบข้อมูลแล้วกด "เปิดขายและดึงลงบิล" ได้เลย', {
          icon: '🔓'
        });
        return;
      }
      if (currentDup?.status === 'active') {
        toast.error(`SKU "${cleanSku}" เปิดขายอยู่ในระบบแล้ว สามารถกดปุ่มดึงลงบิลได้เลย`);
        return;
      }
    }

    if (currentDup?.status === 'active') {
      toast.error(`SKU "${cleanSku}" เปิดขายอยู่ในระบบแล้ว กดปุ่ม "ใช้ SKU นี้ลงบิล" ได้เลย`);
      return;
    }

    if (!cleanName) {
      toast.error('กรุณากรอกชื่อสินค้า');
      return;
    }

    setIsSaving(true);
    try {
      if (currentDup?.status === 'inactive') {
        const existing = currentDup.product || {};
        const patch = {
          sku: cleanSku,
          name: cleanName,
          Price: numWholesale,
          wholesalePrice: numWholesale,
          retailPrice: numRetail,
          isAutoCalc,
          stockQuantity: numStock,
          inStock: numStock > 0,
          category: category || existing.category || 'Other',
          isActive: true
        };

        await inventoryService.updateProduct(cleanSku, patch);
        toast.success(`เปิดขายและอัปเดต ${cleanSku} เรียบร้อย`);
        onProductReady?.({ ...existing, ...patch, id: cleanSku, sku: cleanSku });
      } else {
        const newProduct = {
          sku: cleanSku,
          name: cleanName,
          Price: numWholesale,
          wholesalePrice: numWholesale,
          retailPrice: numRetail,
          isAutoCalc,
          stockQuantity: numStock,
          inStock: numStock > 0,
          bufferStock: 0,
          category: category || 'Other',
          unit: 'ชิ้น',
          isActive: true,
          images: [],
          description: '',
          fullDescription: ''
        };

        await inventoryService.addProduct(newProduct);
        toast.success(`สร้าง SKU ใหม่ ${cleanSku} และดึงลงบิลแล้ว`);
        onProductReady?.({ ...newProduct, id: cleanSku });
      }
    } catch (err) {
      console.error('[BillingV2] Quick SKU save error:', err);
      toast.error(`บันทึก SKU ไม่สำเร็จ: ${err.message || 'กรุณาลองใหม่'}`);
    } finally {
      setIsSaving(false);
    }
  };

  return {
    sku,
    name,
    setName,
    wholesalePrice,
    setWholesalePrice,
    retailPrice,
    setRetailPrice,
    suggestedRetailPrice,
    stockQuantity,
    setStockQuantity,
    category,
    setCategory,
    availableCategories,
    isChecking,
    isSaving,
    duplicateState,
    isInactiveMode: duplicateState?.status === 'inactive',
    effectiveActiveMatch:
      activeCatalogMatch || (duplicateState?.status === 'active' ? duplicateState.product : null),
    handleSkuChange,
    handleSkuBlur,
    inspectSkuInFirestore,
    handleUseExistingActive,
    handleSubmit
  };
}
