import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Gift, X, Save, Sparkles, SlidersHorizontal, ChevronDown, Check } from 'lucide-react';

export default function FreebieModal({
  isOpen,
  onClose,
  formData,
  setFormData,
  categories = [],
  handleSave,
  isProcessing
}) {
  const [isTypeDropdownOpen, setIsTypeDropdownOpen] = React.useState(false);

  const uniqueTypes = React.useMemo(() => {
    const types = categories.map((c) => c.type).filter(Boolean);
    return [...new Set(types)];
  }, [categories]);

  useEffect(() => {
    if (!isOpen) return;
    const onEsc = (e) => {
      if (e.key === 'Escape') {
        if (isTypeDropdownOpen) setIsTypeDropdownOpen(false);
        else onClose?.();
      }
    };
    document.addEventListener('keydown', onEsc);
    return () => document.removeEventListener('keydown', onEsc);
  }, [isOpen, isTypeDropdownOpen, onClose]);

  const handleTypeToggle = (type) => {
    let currentTypes = formData.applicableTypes
      ? formData.applicableTypes.split(',').map((t) => t.trim()).filter(Boolean)
      : [];
    if (currentTypes.includes(type)) {
      currentTypes = currentTypes.filter((t) => t !== type);
    } else {
      currentTypes.push(type);
    }
    setFormData({ ...formData, applicableTypes: currentTypes.join(', ') });
  };

  if (!isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl shadow-[0_24px_60px_-15px_rgba(15,23,42,0.45)] flex flex-col overflow-hidden max-h-[90vh] bg-[#e8eff8]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Dark Obsidian Executive Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-[#0f172a] via-[#172544] to-[#1d2b4f] text-white flex justify-between items-center shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-pink-500 to-rose-600 flex items-center justify-center shadow-lg shadow-pink-500/30 shrink-0">
              <Gift size={20} className="text-white" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight">
                {formData.id ? 'แก้ไขกฎของแถมอัตโนมัติ' : 'สร้างกฎของแถมใหม่'}
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">
                กำหนดสินค้าที่แถมและเงื่อนไขการคำนวณอัตโนมัติในบิล
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 flex flex-col gap-4 overflow-y-auto custom-scrollbar">
          {/* Zone 1: ข้อมูลของแถม */}
          <div className="bg-white p-5 rounded-xl shadow-[0_2px_10px_-3px_rgba(15,23,42,0.08)] space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-800 pb-2 border-b border-slate-100">
              <Sparkles size={16} className="text-pink-600" />
              <span>ข้อมูลของแถม</span>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">
                ชื่อแคมเปญ <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="เช่น ซื้อจอทุกรุ่น แถมกาว / ซื้อครบ 500 แถมแก้วน้ำ"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-pink-500/30 outline-none text-sm font-semibold transition-all"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1.5 block">
                  SKU สินค้าที่แถม <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="เช่น FREE-GIFT-01"
                  value={formData.itemName}
                  onChange={(e) => setFormData({ ...formData, itemName: e.target.value.toUpperCase() })}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-pink-500/30 outline-none text-sm font-bold uppercase transition-all"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600 mb-1.5 block">
                    จำนวนที่แถม <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={formData.qty}
                    onChange={(e) => setFormData({ ...formData, qty: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-lg bg-slate-50 text-slate-900 focus:bg-white focus:ring-2 focus:ring-pink-500/30 outline-none text-sm font-bold text-center transition-all"
                  />
                  <span className="text-[11px] text-slate-500 mt-1 block text-center">
                    {formData.distributionMode === 'per_item' ? 'ต่อ 1 ชิ้นสินค้า' : 'รวมต่อ 1 บิล'}
                  </span>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 mb-1.5 block">
                    สูงสุดต่อบิล
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={formData.maxPerBill}
                    onChange={(e) => setFormData({ ...formData, maxPerBill: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-lg bg-slate-50 text-slate-900 focus:bg-white focus:ring-2 focus:ring-pink-500/30 outline-none text-sm font-bold text-center transition-all"
                  />
                  <span className="text-[11px] text-slate-500 mt-1 block text-center">
                    ลิมิตสูงสุด/บิล
                  </span>
                </div>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">
                รูปแบบการคำนวณของแถม <span className="text-rose-500">*</span>
              </label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                <label
                  className={`flex items-start gap-2.5 p-3 rounded-lg cursor-pointer transition-all ${
                    formData.distributionMode !== 'per_item'
                      ? 'bg-pink-50 ring-2 ring-pink-500/40 text-pink-950'
                      : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <input
                    type="radio"
                    name="distributionMode"
                    value="per_bill"
                    checked={formData.distributionMode !== 'per_item'}
                    onChange={(e) => setFormData({ ...formData, distributionMode: e.target.value })}
                    className="mt-0.5 accent-pink-600"
                  />
                  <div>
                    <div className="text-xs font-bold">แจกคงที่ต่อบิล (Per Bill)</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      แจก 1 ชุดต่อบิลเมื่อตรงเงื่อนไข ไม่คูณตามจำนวนชิ้น
                    </div>
                  </div>
                </label>

                <label
                  className={`flex items-start gap-2.5 p-3 rounded-lg cursor-pointer transition-all ${
                    formData.distributionMode === 'per_item'
                      ? 'bg-pink-50 ring-2 ring-pink-500/40 text-pink-950'
                      : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <input
                    type="radio"
                    name="distributionMode"
                    value="per_item"
                    checked={formData.distributionMode === 'per_item'}
                    onChange={(e) => setFormData({ ...formData, distributionMode: e.target.value })}
                    className="mt-0.5 accent-pink-600"
                  />
                  <div>
                    <div className="text-xs font-bold">แจกตามจำนวนสินค้า (Per Item)</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      คูณจำนวนของแถมตามชิ้นที่ซื้อ (เช่น ซื้อ 5 แถม 5)
                    </div>
                  </div>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1.5 block">
                  จำกัดเฉพาะสินค้า (SKU)
                </label>
                <input
                  type="text"
                  placeholder="เช่น CASE-01, RAM-02 (เว้นว่าง = ทั้งร้าน)"
                  value={formData.applicableSkus}
                  onChange={(e) => setFormData({ ...formData, applicableSkus: e.target.value.toUpperCase() })}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-pink-500/30 outline-none text-sm font-semibold uppercase transition-all"
                />
              </div>

              <div className="relative">
                <label className="text-xs font-semibold text-slate-600 mb-1.5 block">
                  จำกัดเฉพาะหมวดหมู่ (TYPE)
                </label>
                <div
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 hover:bg-slate-100 cursor-pointer flex justify-between items-center min-h-[42px] transition-colors"
                  onClick={() => setIsTypeDropdownOpen(!isTypeDropdownOpen)}
                >
                  <div className="text-sm font-semibold text-slate-800 truncate pr-2">
                    {formData.applicableTypes || (
                      <span className="text-slate-400 font-normal">ทั้งหมด (ไม่จำกัด)</span>
                    )}
                  </div>
                  <ChevronDown
                    size={16}
                    className={`text-slate-400 transition-transform ${isTypeDropdownOpen ? 'rotate-180' : ''}`}
                  />
                </div>

                {isTypeDropdownOpen && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setIsTypeDropdownOpen(false)} />
                    <div className="absolute top-full left-0 right-0 mt-1.5 bg-white rounded-xl shadow-xl z-20 max-h-48 overflow-y-auto py-1.5 custom-scrollbar ring-1 ring-slate-900/5">
                      {uniqueTypes.length === 0 ? (
                        <div className="p-3 text-sm text-slate-500 text-center">ไม่พบหมวดหมู่</div>
                      ) : (
                        uniqueTypes.map((type) => {
                          const isSelected = formData.applicableTypes
                            ?.split(',')
                            .map((t) => t.trim())
                            .includes(type);
                          return (
                            <div
                              key={type}
                              className="px-3.5 py-2 hover:bg-pink-50 cursor-pointer flex items-center gap-2.5"
                              onClick={() => handleTypeToggle(type)}
                            >
                              <div
                                className={`w-4 h-4 rounded flex items-center justify-center transition-colors ${
                                  isSelected
                                    ? 'bg-pink-600 text-white'
                                    : 'bg-slate-100 text-transparent'
                                }`}
                              >
                                <Check size={12} strokeWidth={3} />
                              </div>
                              <span className="text-sm font-semibold text-slate-700">{type}</span>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Zone 2: เงื่อนไขการรับสิทธิ์ */}
          <div className="bg-white p-5 rounded-xl shadow-[0_2px_10px_-3px_rgba(15,23,42,0.08)] space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-800 pb-2 border-b border-slate-100">
              <SlidersHorizontal size={16} className="text-blue-600" />
              <span>เงื่อนไขการรับสิทธิ์และโควต้า</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1.5 block">
                  ยอดซื้อขั้นต่ำ (บาท)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    placeholder="0 = แจกทุกบิล"
                    value={formData.minSpend}
                    onChange={(e) => setFormData({ ...formData, minSpend: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500/30 outline-none text-sm font-bold pr-10 text-right transition-all"
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">
                    ฿
                  </span>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1.5 block">
                  จำนวนชิ้นขั้นต่ำ (ชิ้น)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    placeholder="0 = ไม่มีขั้นต่ำ"
                    value={formData.minQty}
                    onChange={(e) => setFormData({ ...formData, minQty: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500/30 outline-none text-sm font-bold pr-12 text-right transition-all"
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">
                    ชิ้น
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1.5 block">
                  กลุ่มลูกค้าเป้าหมาย
                </label>
                <select
                  value={formData.customerType}
                  onChange={(e) => setFormData({ ...formData, customerType: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500/30 outline-none text-sm font-semibold cursor-pointer transition-all"
                >
                  <option value="ALL">ลูกค้าทั้งหมด (All)</option>
                  <option value="RETAIL">ลูกค้าปลีก/ทั่วไป (Retail)</option>
                  <option value="WHOLESALE">ลูกค้าส่ง/ตัวแทน (Wholesale)</option>
                  <option value="VIP">เฉพาะลูกค้า VIP เท่านั้น</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1.5 block">
                  จำกัดจำนวนสิทธิ์ทั้งหมด (เว้นว่าง = ไม่จำกัด)
                </label>
                <div className="flex gap-2.5 items-center">
                  <input
                    type="number"
                    min="1"
                    placeholder="เช่น 100 สิทธิ์"
                    value={formData.quotaLimit}
                    onChange={(e) => setFormData({ ...formData, quotaLimit: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500/30 outline-none text-sm font-bold transition-all"
                  />
                  {formData.id && formData.quotaLimit && (
                    <span className="text-xs font-bold text-pink-700 bg-pink-50 px-3 py-2 rounded-lg whitespace-nowrap">
                      ใช้แล้ว {formData.quotaUsed || 0}/{formData.quotaLimit}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1.5 block">
                  วันที่เริ่ม (เว้นว่าง = เริ่มทันที)
                </label>
                <input
                  type="date"
                  value={formData.startDate}
                  onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500/30 outline-none text-sm font-semibold transition-all"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1.5 block">
                  วันที่สิ้นสุด (เว้นว่าง = ไม่มีกำหนด)
                </label>
                <input
                  type="date"
                  value={formData.endDate}
                  onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500/30 outline-none text-sm font-semibold transition-all"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-1 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 bg-white text-slate-700 font-semibold rounded-lg hover:bg-slate-100 shadow-xs transition-colors cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={isProcessing}
              className="px-6 py-2.5 bg-gradient-to-r from-pink-600 to-rose-600 hover:from-pink-700 hover:to-rose-700 text-white font-bold rounded-lg shadow-lg shadow-pink-600/25 flex items-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
            >
              <Save size={17} />
              {isProcessing ? 'กำลังบันทึก...' : 'บันทึกกฎของแถม'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
