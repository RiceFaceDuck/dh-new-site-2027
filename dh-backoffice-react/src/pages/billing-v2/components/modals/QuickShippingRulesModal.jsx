import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Plus, Settings2, Trash2, X } from 'lucide-react';

const QUICK_COURIER_OPTIONS = [
  'Kerry Express',
  'Flash Express',
  'J&T Express',
  'SPX Express',
  'ไปรษณีย์ไทย (EMS)',
  'Grab / Lalamove',
  'อื่นๆ'
];

const INITIAL_FORM = {
  company: 'Kerry Express',
  matchType: 'all',
  targetValue: '',
  minQty: 1,
  maxQty: 9999,
  shippingFee: 50
};

export default function QuickShippingRulesModal({
  isOpen,
  onClose,
  rules = [],
  defaultFee = 60,
  onSaveDefaultFee,
  onAddRule,
  onToggleRule,
  onDeleteRule,
  isSaving = false
}) {
  const [feeInput, setFeeInput] = useState(String(defaultFee ?? 60));
  const [form, setForm] = useState(INITIAL_FORM);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setFeeInput(String(defaultFee ?? 60));
      setFormError('');
    }
  }, [isOpen, defaultFee]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSaveDefault = () => {
    const parsed = Math.max(0, Number(feeInput) || 0);
    setFeeInput(String(parsed));
    onSaveDefaultFee?.(parsed);
  };

  const handleSubmitRule = (e) => {
    e.preventDefault();
    setFormError('');

    const minQty = Math.max(1, Number(form.minQty) || 1);
    const maxQty = Math.max(minQty, Number(form.maxQty) || 9999);
    const shippingFee = Math.max(0, Number(form.shippingFee) || 0);
    const cleanTarget = String(form.targetValue || '').trim();

    if (form.matchType !== 'all' && !cleanTarget) {
      setFormError(form.matchType === 'sku' ? 'กรุณาระบุรหัส SKU' : 'กรุณาระบุชื่อหมวดหมู่สินค้า');
      return;
    }

    onAddRule?.({
      ruleType: 'shipping',
      company: form.company,
      matchType: form.matchType,
      productType: form.matchType === 'category' ? cleanTarget : 'All',
      sku: form.matchType === 'sku' ? cleanTarget.toUpperCase() : '',
      minQty,
      maxQty,
      shippingFee,
      isActive: true
    });

    setForm((prev) => ({ ...prev, targetValue: '' }));
  };

  const formatRuleCondition = (rule) => {
    const range = `${rule.minQty ?? 1}–${rule.maxQty ?? 9999} ชิ้น`;
    if (rule.matchType === 'sku' && rule.sku) return `SKU: ${rule.sku} (${range})`;
    if (rule.matchType === 'category' && rule.productType && rule.productType !== 'All') {
      return `หมวด: ${rule.productType} (${range})`;
    }
    return `สินค้าทั้งหมด (${range})`;
  };

  return createPortal(
    <div
      className="bv2-portal-root fixed inset-0 z-[100] bg-slate-900/45 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[620px] bg-white rounded-lg shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <Settings2 size={17} className="text-blue-600 shrink-0" />
            <div>
              <h3 className="text-[15px] font-semibold text-slate-900 leading-tight">
                ตั้งค่ากฎค่าขนส่งด่วน
              </h3>
              <p className="text-[11.5px] text-slate-500">
                ปรับค่าส่งเริ่มต้นและเงื่อนไขคำนวณอัตโนมัติได้ทันทีจากหน้าบิล
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
            aria-label="ปิดหน้าต่าง"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1">
          {/* Default Shipping Fee Bar */}
          <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 flex-wrap">
            <div>
              <div className="text-[13px] font-semibold text-slate-800">
                ค่าจัดส่งเริ่มต้น (Default Fee)
              </div>
              <div className="text-[11.5px] text-slate-500">
                ใช้คิดอัตโนมัติเมื่อสินค้าในบิลไม่ตรงกับกฎใดเลย
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                value={feeInput}
                onChange={(e) => setFeeInput(e.target.value)}
                className="w-[88px] h-[32px] px-2.5 text-right text-[13px] font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
              />
              <span className="text-[12.5px] text-slate-600">บาท</span>
              <button
                type="button"
                disabled={isSaving}
                onClick={handleSaveDefault}
                className="h-[32px] px-3 rounded text-[12px] font-semibold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                บันทึก
              </button>
            </div>
          </div>

          {/* Quick Add Rule Form */}
          <form onSubmit={handleSubmitRule} className="px-5 py-3.5 border-b border-slate-200 space-y-2.5">
            <div className="text-[12.5px] font-semibold text-slate-800">
              + เพิ่มเงื่อนไขค่าขนส่งใหม่
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">บริษัทขนส่ง</label>
                <select
                  value={form.company}
                  onChange={(e) => setForm((p) => ({ ...p, company: e.target.value }))}
                  className="w-full h-[32px] px-2 text-[12.5px] bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
                >
                  {QUICK_COURIER_OPTIONS.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">เงื่อนไขจับคู่</label>
                <select
                  value={form.matchType}
                  onChange={(e) => setForm((p) => ({ ...p, matchType: e.target.value, targetValue: '' }))}
                  className="w-full h-[32px] px-2 text-[12.5px] bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
                >
                  <option value="all">สินค้าทั้งหมด (All)</option>
                  <option value="category">หมวดหมู่สินค้า</option>
                  <option value="sku">รหัสสินค้า (SKU)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  {form.matchType === 'sku'
                    ? 'รหัส SKU'
                    : form.matchType === 'category'
                      ? 'ชื่อหมวดหมู่'
                      : 'ขอบเขต'}
                </label>
                <input
                  type="text"
                  disabled={form.matchType === 'all'}
                  value={form.matchType === 'all' ? 'ใช้กับสินค้าทุกชิ้น' : form.targetValue}
                  onChange={(e) => setForm((p) => ({ ...p, targetValue: e.target.value }))}
                  placeholder={form.matchType === 'sku' ? 'เช่น KBAS100' : 'เช่น Battery, LED'}
                  className="w-full h-[32px] px-2.5 text-[12.5px] bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500 disabled:bg-slate-100 disabled:text-slate-400"
                />
              </div>
            </div>

            <div className="flex items-end gap-2 flex-wrap">
              <div className="w-[82px]">
                <label className="block text-[11px] text-slate-500 mb-1">ขั้นต่ำ (ชิ้น)</label>
                <input
                  type="number"
                  min={1}
                  value={form.minQty}
                  onChange={(e) => setForm((p) => ({ ...p, minQty: e.target.value }))}
                  className="w-full h-[32px] px-2 text-[12.5px] text-right bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="w-[88px]">
                <label className="block text-[11px] text-slate-500 mb-1">สูงสุด (ชิ้น)</label>
                <input
                  type="number"
                  min={1}
                  value={form.maxQty}
                  onChange={(e) => setForm((p) => ({ ...p, maxQty: e.target.value }))}
                  className="w-full h-[32px] px-2 text-[12.5px] text-right bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="w-[104px]">
                <label className="block text-[11px] text-slate-500 mb-1">ค่าส่ง (บาท)</label>
                <input
                  type="number"
                  min={0}
                  value={form.shippingFee}
                  onChange={(e) => setForm((p) => ({ ...p, shippingFee: e.target.value }))}
                  className="w-full h-[32px] px-2 text-[12.5px] text-right font-semibold bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>
              <button
                type="submit"
                disabled={isSaving}
                className="ml-auto h-[32px] px-3.5 rounded text-[12.5px] font-semibold bg-emerald-600 text-white hover:bg-emerald-700 inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <Plus size={14} /> เพิ่มกฎ
              </button>
            </div>
            {formError && <p className="text-[11.5px] text-rose-600 font-medium">{formError}</p>}
          </form>

          {/* Rules List */}
          <div className="px-5 py-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[12.5px] font-semibold text-slate-700">
                กฎที่ตั้งไว้ ({rules.length} รายการ)
              </span>
              <span className="text-[11px] text-slate-400">เปิด/ปิด หรือลบได้ทันที</span>
            </div>

            {rules.length === 0 ? (
              <div className="py-8 text-center text-[12.5px] text-slate-400">
                ยังไม่มีเงื่อนไขค่าขนส่ง — ระบบจะใช้ค่าจัดส่งเริ่มต้น ({defaultFee} บาท)
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {rules.map((rule) => (
                  <div
                    key={rule.id}
                    className={`py-2.5 flex items-center justify-between gap-3 ${
                      rule.isActive ? '' : 'opacity-55'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[13px] font-semibold text-slate-800 truncate">
                          {rule.company || 'ไม่ระบุขนส่ง'}
                        </span>
                        <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                          {formatRuleCondition(rule)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[13px] font-semibold text-emerald-700 tabular-nums min-w-[56px] text-right">
                        ฿{Number(rule.shippingFee || 0).toLocaleString()}
                      </span>
                      <button
                        type="button"
                        onClick={() => onToggleRule?.(rule)}
                        className={`px-2.5 py-1 rounded text-[11.5px] font-semibold cursor-pointer ${
                          rule.isActive
                            ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {rule.isActive ? 'เปิดอยู่' : 'ปิดอยู่'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRule?.(rule.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                        title="ลบกฎนี้"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="h-[32px] px-4 rounded text-[12.5px] font-medium bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            เสร็จสิ้น
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
