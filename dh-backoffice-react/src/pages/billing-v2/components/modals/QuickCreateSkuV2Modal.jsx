import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, CheckCircle2, PackagePlus, RotateCcw, Search, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { doc, getDoc } from 'firebase/firestore';
import { getCollectionPath } from 'dh-shared/src/firebase/pathUtils';
import { db } from '../../../../firebase/config';
import { inventoryService } from '../../../../firebase/inventoryService';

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

const normalizeSkuInput = (val) =>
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

export default function QuickCreateSkuV2Modal({
  isOpen,
  initialText = '',
  initialPrice = 0,
  initialQty = 1,
  existingProducts = [],
  onClose,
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
  }, [isOpen, initialText, initialPrice, initialQty]);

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
      const isInactive = data.isActive === false;

      if (isInactive) {
        const state = { status: 'inactive', product: data };
        setDuplicateState(state);
        // Prefill existing fields so cashier can quickly review & edit before reactivating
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
    const numRetail =
      retailPrice !== '' && retailPrice !== null
        ? Math.max(0, Number(retailPrice) || 0)
        : numWholesale;
    const numStock = Math.max(0, parseInt(stockQuantity, 10) || 0);

    if (!cleanSku) {
      toast.error('กรุณากรอกรหัส SKU');
      return;
    }

    // If user hasn't checked this SKU yet, verify against Firestore first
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
        // Reactivate & quick-edit existing inactive SKU (preserves existing images/history via updateProduct)
        const existing = currentDup.product || {};
        const patch = {
          sku: cleanSku,
          name: cleanName,
          Price: numWholesale,
          wholesalePrice: numWholesale,
          retailPrice: numRetail,
          stockQuantity: numStock,
          inStock: numStock > 0,
          category: category || existing.category || 'Other',
          isActive: true
        };

        await inventoryService.updateProduct(cleanSku, patch);
        const reactivatedProduct = {
          ...existing,
          ...patch,
          id: cleanSku,
          sku: cleanSku
        };
        toast.success(`เปิดขายและอัปเดต ${cleanSku} เรียบร้อย`);
        onProductReady?.(reactivatedProduct);
      } else {
        // Quick create brand new SKU with minimal required fields
        const newProduct = {
          sku: cleanSku,
          name: cleanName,
          Price: numWholesale,
          wholesalePrice: numWholesale,
          retailPrice: numRetail,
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

  if (!isOpen) return null;

  const isInactiveMode = duplicateState?.status === 'inactive';
  const effectiveActiveMatch =
    activeCatalogMatch || (duplicateState?.status === 'active' ? duplicateState.product : null);

  return createPortal(
    <div
      className="fixed inset-0 z-[105] bg-slate-900/45 flex items-center justify-center p-4"
      onClick={onClose}
      style={{ fontFamily: "'Prompt', sans-serif" }}
    >
      <div
        className="w-full max-w-[500px] bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
          <div className="flex items-center gap-2">
            {isInactiveMode ? (
              <RotateCcw size={18} className="text-amber-600" />
            ) : (
              <PackagePlus size={18} className="text-blue-600" />
            )}
            <h3 className="text-[16px] font-semibold text-slate-900">
              {isInactiveMode ? 'เปิดขายและแก้ไข SKU แบบเร็ว' : 'สร้าง SKU ใหม่แบบเร็ว'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md cursor-pointer"
          >
            <X size={17} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit}>
          <div className="p-5 space-y-3.5 max-h-[78vh] overflow-y-auto">
            <p className="text-[12.5px] text-slate-500 leading-relaxed">
              กรอกแค่ข้อมูลจำเป็นเพื่อลงคลังและขายได้ทันที (รายละเอียดอื่นๆ กับรูปภาพค่อยไปเติมทีหลังที่หน้าสต๊อกสินค้าได้)
            </p>

            {/* SKU Input + Instant Check */}
            <div className="space-y-1">
              <label className="block text-[12.5px] font-medium text-slate-700">
                รหัส SKU <span className="text-red-500">*</span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={sku}
                  onChange={(e) => handleSkuChange(e.target.value)}
                  onBlur={() => {
                    if (sku.trim() && normalizeSkuInput(sku) !== lastCheckedSkuRef.current) {
                      inspectSkuInFirestore(sku);
                    }
                  }}
                  placeholder="เช่น ACC-TB01 หรือรหัสสินค้า"
                  className="flex-1 h-9 px-3 text-[13.5px] font-semibold uppercase border border-slate-300 rounded-md focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  style={{ fontFamily: "'IBM Plex Sans Thai', sans-serif" }}
                  autoFocus={!sku}
                />
                <button
                  type="button"
                  disabled={!sku.trim() || isChecking}
                  onClick={() => inspectSkuInFirestore(sku)}
                  className="h-9 px-3 rounded-md text-[12.5px] font-medium border border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100 disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Search size={14} />
                  {isChecking ? 'กำลังตรวจ...' : 'เช็คซ้ำ'}
                </button>
              </div>
            </div>

            {/* Banner: Duplicate Active SKU */}
            {effectiveActiveMatch && (
              <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2 min-w-0">
                  <CheckCircle2 size={17} className="text-blue-600 shrink-0 mt-0.5" />
                  <div className="text-[12.5px] text-blue-900 min-w-0">
                    <div className="font-semibold">
                      รหัส {effectiveActiveMatch.sku} เปิดขายอยู่ในคลังแล้ว
                    </div>
                    <div className="text-blue-700 truncate">
                      {effectiveActiveMatch.name} · คงเหลือ{' '}
                      {Number(effectiveActiveMatch.stockQuantity ?? 0)} ชิ้น
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleUseExistingActive(effectiveActiveMatch)}
                  className="px-2.5 h-8 rounded-md bg-blue-600 text-white text-[12px] font-medium hover:bg-blue-700 cursor-pointer shrink-0"
                >
                  ใช้ SKU นี้ลงบิล
                </button>
              </div>
            )}

            {/* Banner: Duplicate Inactive SKU -> Quick Reactivate & Edit */}
            {isInactiveMode && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 flex items-start gap-2.5">
                <AlertTriangle size={18} className="text-amber-600 shrink-0 mt-0.5" />
                <div className="text-[12.5px] text-amber-900 leading-relaxed">
                  <div className="font-semibold">
                    พบ SKU &ldquo;{duplicateState.product.sku}&rdquo; เดิมที่ปิดการขายอยู่
                  </div>
                  <div className="text-amber-800">
                    ระบบดึงข้อมูลเดิมมาให้แล้ว สามารถแก้ไขชื่อ/ราคา/สต็อกด้านล่าง แล้วกด{' '}
                    <strong>เปิดขายและดึงลงบิล</strong> ได้เลย (รูปภาพและประวัติเดิมยังอยู่ครบ)
                  </div>
                </div>
              </div>
            )}

            {/* Product Name */}
            <div className="space-y-1">
              <label className="block text-[12.5px] font-medium text-slate-700">
                ชื่อสินค้า <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="เช่น แปรงสีฟัน หรือ ชื่ออะไหล่รุ่น..."
                className="w-full h-9 px-3 text-[13.5px] border border-slate-300 rounded-md focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                autoFocus={Boolean(sku) && !name}
              />
            </div>

            {/* Prices & Stock */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="space-y-1">
                <label className="block text-[12px] font-medium text-slate-700">
                  ราคาส่ง / ฐาน (฿)
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={wholesalePrice}
                  onChange={(e) => setWholesalePrice(e.target.value)}
                  placeholder="0"
                  className="w-full h-9 px-2.5 text-right text-[13.5px] border border-slate-300 rounded-md focus:outline-none focus:border-blue-500"
                  style={{ fontFamily: "'IBM Plex Sans Thai', sans-serif" }}
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[12px] font-medium text-slate-700">
                  ราคาปลีก (฿)
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={retailPrice}
                  onChange={(e) => setRetailPrice(e.target.value)}
                  placeholder={wholesalePrice || 'เท่าราคาส่ง'}
                  className="w-full h-9 px-2.5 text-right text-[13.5px] border border-slate-300 rounded-md focus:outline-none focus:border-blue-500"
                  style={{ fontFamily: "'IBM Plex Sans Thai', sans-serif" }}
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[12px] font-medium text-slate-700">
                  สต็อกพร้อมขาย
                </label>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={stockQuantity}
                  onChange={(e) => setStockQuantity(e.target.value)}
                  className="w-full h-9 px-2.5 text-right text-[13.5px] border border-slate-300 rounded-md focus:outline-none focus:border-blue-500"
                  style={{ fontFamily: "'IBM Plex Sans Thai', sans-serif" }}
                />
              </div>
            </div>

            {/* Category */}
            <div className="space-y-1">
              <label className="block text-[12.5px] font-medium text-slate-700">
                หมวดหมู่ (เลือกทีหลังได้)
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full h-9 px-2.5 text-[13px] border border-slate-300 rounded-md bg-white focus:outline-none focus:border-blue-500"
              >
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 px-5 py-3 bg-slate-50 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-3.5 h-9 rounded-md text-[13px] font-medium bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={isSaving || isChecking || Boolean(effectiveActiveMatch)}
              className={`px-4 h-9 rounded-md text-[13px] font-medium text-white disabled:opacity-50 cursor-pointer ${
                isInactiveMode
                  ? 'bg-amber-600 hover:bg-amber-700'
                  : 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              {isSaving
                ? 'กำลังบันทึก...'
                : isInactiveMode
                  ? 'เปิดขายและดึงลงบิล'
                  : 'สร้าง SKU และดึงลงบิล'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
