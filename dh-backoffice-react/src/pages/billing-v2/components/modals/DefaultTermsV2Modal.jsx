import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Clock, RotateCcw, Settings, ShieldAlert, User, X } from 'lucide-react';
import { DEFAULT_WARRANTY_TERMS } from '../../utils/billingV2Formatters';

const formatThaiStamp = (tsMs) => {
  if (!tsMs) return '';
  const d = new Date(tsMs);
  if (Number.isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyyTH = d.getFullYear() + 543;
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyyTH} เวลา ${hh}:${min} น.`;
};

export default function DefaultTermsV2Modal({
  isOpen,
  defaultTermsConfig,
  hasManagerAccess = false,
  onSave,
  onClose
}) {
  const [text, setText] = useState(defaultTermsConfig?.defaultTerms || DEFAULT_WARRANTY_TERMS);
  const [applyToCurrent, setApplyToCurrent] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setText(defaultTermsConfig?.defaultTerms || DEFAULT_WARRANTY_TERMS);
    setApplyToCurrent(true);
  }, [isOpen, defaultTermsConfig?.defaultTerms]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !isSaving) onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isSaving, onClose]);

  if (!isOpen) return null;

  const hasStamp = Boolean(defaultTermsConfig?.updatedByName || defaultTermsConfig?.updatedAtMs);
  const formattedTime = formatThaiStamp(defaultTermsConfig?.updatedAtMs);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!hasManagerAccess || isSaving) return;
    const clean = String(text || '').trim();
    if (!clean) return;
    setIsSaving(true);
    try {
      const ok = await onSave?.(clean, applyToCurrent);
      if (ok !== false) onClose?.();
    } finally {
      setIsSaving(false);
    }
  };

  return createPortal(
    <div
      className="bv2-portal-root fixed inset-0 z-[110] bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={() => !isSaving && onClose?.()}
    >
      <div
        className="w-full max-w-lg bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-50 border-b border-slate-200">
          <div className="flex items-center gap-2 text-[14.5px] font-semibold text-slate-900">
            <Settings size={17} className="text-blue-600" />
            <span>ตั้งค่า &ldquo;ข้อกำหนดและเงื่อนไข&rdquo; เริ่มต้น</span>
          </div>
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
            aria-label="ปิดหน้าต่าง"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <p className="text-[12.5px] text-slate-600 leading-relaxed">
            ข้อความนี้จะถูกเติมเป็นค่าเริ่มต้นให้อัตโนมัติใน<strong>ทุกบิลใหม่</strong>ที่เปิดหลังจากนี้ และใช้พิมพ์ท้ายใบเสร็จ A5 (ไม่กระทบกับบิลเก่าที่บันทึกไปแล้ว)
          </p>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[12.5px] font-semibold text-slate-800">
                ข้อความข้อกำหนดและเงื่อนไข (Default)
              </label>
              {hasManagerAccess && (
                <button
                  type="button"
                  onClick={() => setText(DEFAULT_WARRANTY_TERMS)}
                  className="inline-flex items-center gap-1 text-[11.5px] text-slate-500 hover:text-blue-600 cursor-pointer"
                >
                  <RotateCcw size={12} /> คืนค่ามาตรฐานระบบ
                </button>
              )}
            </div>
            <textarea
              className="bv2-textarea w-full text-[13px] leading-relaxed"
              rows={4}
              value={text}
              disabled={!hasManagerAccess || isSaving}
              onChange={(e) => setText(e.target.value)}
              placeholder="กรอกข้อความข้อกำหนดและเงื่อนไขการรับประกัน..."
            />
          </div>

          {/* Last Updated Audit Stamp */}
          <div className="rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-[12px] text-slate-600 space-y-1">
            {hasStamp ? (
              <>
                <div className="flex items-center gap-1.5">
                  <User size={13} className="text-slate-400 shrink-0" />
                  <span>
                    แก้ไขล่าสุดโดย:{' '}
                    <strong className="text-slate-800">
                      {defaultTermsConfig.updatedByName || 'ไม่ระบุ'}
                    </strong>
                  </span>
                </div>
                {formattedTime && (
                  <div className="flex items-center gap-1.5">
                    <Clock size={13} className="text-slate-400 shrink-0" />
                    <span>
                      วัน-เวลาล่าสุด:{' '}
                      <strong className="text-slate-800 bv2-num">{formattedTime}</strong>
                    </span>
                  </div>
                )}
              </>
            ) : (
              <div className="flex items-center gap-1.5 text-slate-500">
                <Clock size={13} className="text-slate-400 shrink-0" />
                <span>ยังใช้ข้อความมาตรฐานระบบ (ยังไม่เคยมีการแก้ไข)</span>
              </div>
            )}
          </div>

          {hasManagerAccess ? (
            <label className="inline-flex items-center gap-2 text-[12.5px] text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={applyToCurrent}
                onChange={(e) => setApplyToCurrent(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span>นำข้อความนี้ไปใส่ในบิลที่กำลังเปิดอยู่ตอนนี้ด้วย</span>
            </label>
          ) : (
            <div className="flex items-center gap-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-[12px] text-amber-800">
              <ShieldAlert size={15} className="shrink-0 text-amber-600" />
              <span>เฉพาะผู้จัดการหรือแอดมินที่สามารถบันทึกการตั้งค่าเริ่มต้นได้</span>
            </div>
          )}

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              disabled={isSaving}
              onClick={onClose}
              className="bv2-btn bv2-btn-secondary bv2-btn-sm"
            >
              ปิด
            </button>
            {hasManagerAccess && (
              <button
                type="submit"
                disabled={isSaving || !String(text || '').trim()}
                className="bv2-btn bv2-btn-primary bv2-btn-sm"
              >
                {isSaving ? 'กำลังบันทึก...' : 'บันทึกเป็นค่าเริ่มต้น'}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
