import { createPortal } from 'react-dom';
import { AlertTriangle, CheckCircle2, PackagePlus, RotateCcw, Search, X } from 'lucide-react';
import { useQuickCreateSku } from '../../hooks/useQuickCreateSku';

export default function QuickCreateSkuV2Modal({
  isOpen,
  initialText = '',
  initialPrice = 0,
  initialQty = 1,
  existingProducts = [],
  onClose,
  onProductReady
}) {
  const {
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
    isInactiveMode,
    effectiveActiveMatch,
    handleSkuChange,
    handleSkuBlur,
    inspectSkuInFirestore,
    handleUseExistingActive,
    handleSubmit
  } = useQuickCreateSku({
    isOpen,
    initialText,
    initialPrice,
    initialQty,
    existingProducts,
    onProductReady
  });

  if (!isOpen) return null;

  return createPortal(
    <div
      className="bv2-portal-root fixed inset-0 z-[105] bg-slate-900/45 flex items-center justify-center p-4"
      onClick={onClose}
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
                  onBlur={handleSkuBlur}
                  placeholder="เช่น ACC-TB01 หรือรหัสสินค้า"
                  className="bv2-num flex-1 h-9 px-3 text-[13.5px] font-semibold uppercase border border-slate-300 rounded-md focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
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
                  className="bv2-num w-full h-9 px-2.5 text-right text-[13.5px] border border-slate-300 rounded-md focus:outline-none focus:border-blue-500"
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
                  placeholder={suggestedRetailPrice > 0 ? `อัตโนมัติ: ฿${suggestedRetailPrice.toLocaleString()}` : 'คำนวณอัตโนมัติตามสูตร'}
                  className="bv2-num w-full h-9 px-2.5 text-right text-[13.5px] border border-slate-300 rounded-md focus:outline-none focus:border-blue-500"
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
                  className="bv2-num w-full h-9 px-2.5 text-right text-[13.5px] border border-slate-300 rounded-md focus:outline-none focus:border-blue-500"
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
