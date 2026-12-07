import { useRef } from 'react';
import { AlertTriangle, CheckCircle2, ScanText, Settings, Trash2, Upload } from 'lucide-react';
import { getRenderableImageUrl, handleImageError } from 'dh-shared';
import { formatMoney, PAYMENT_MODE_OPTIONS } from '../../utils/billingV2Formatters';
import { MAX_BILLING_SLIPS, normalizeOrderSlips } from '../../utils/billingV2DraftMapper';
import NumericInput from './NumericInput';

export default function PaymentAndSlipSection({
  draft,
  calc,
  isUploadingSlip,
  isVerifyingOcr = false,
  autoSlipOcr = false,
  cashInputRef,
  onUpdateDraft,
  onPaymentModeChange,
  onSlipUpload,
  onRemoveSlip,
  onVerifySlipOcr,
  onToggleAutoSlipOcr,
  onOpenDefaultTerms
}) {
  const fileInputRef = useRef(null);
  const slips = normalizeOrderSlips(draft);
  const cashReceivedNum = Number(draft.cashReceived) || 0;
  const cashDiff = Math.round((cashReceivedNum - calc.remainingToPay) * 100) / 100;

  return (
    <div className="space-y-4">
      {/* Sheet 3: Terms + Slip Dropzone */}
      <section className="bv2-sheet p-4 sm:px-5">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          <div>
            <div className="flex items-center gap-1.5 mb-1.5">
              <label className="block text-[13px] font-semibold text-slate-800">
                ข้อกำหนดและเงื่อนไข
              </label>
              {onOpenDefaultTerms && (
                <button
                  type="button"
                  onClick={onOpenDefaultTerms}
                  title="ตั้งค่าข้อกำหนดและเงื่อนไขเริ่มต้น (Default)"
                  aria-label="ตั้งค่าข้อกำหนดและเงื่อนไขเริ่มต้น"
                  className="inline-flex items-center justify-center w-6 h-6 rounded-md text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                >
                  <Settings size={14} />
                </button>
              )}
            </div>
            <textarea
              className="bv2-textarea"
              rows={4}
              value={draft.terms}
              onChange={(e) => onUpdateDraft({ terms: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-[13px] font-semibold text-slate-800 mb-1.5">
              แนบสลิปโอนเงิน / ไฟล์ประกอบ
            </label>
            <div className="p-4 rounded-md border border-dashed border-slate-400 bg-white space-y-3">
            <div className="flex items-center gap-3 flex-wrap">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  const selected = Array.from(e.target.files || []);
                  if (selected.length > 0) onSlipUpload(selected);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                className="bv2-btn bv2-btn-secondary bv2-btn-sm"
                disabled={isUploadingSlip || slips.length >= MAX_BILLING_SLIPS}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={14} />
                {isUploadingSlip
                  ? 'กำลังอัปโหลดสลิป...'
                  : slips.length > 0
                    ? `เพิ่มสลิป (${slips.length}/${MAX_BILLING_SLIPS}) / Ctrl+V`
                    : 'อัปโหลดสลิป / แปะ Ctrl+V'}
              </button>
              <label className="inline-flex items-center gap-1.5 text-[12px] text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={Boolean(autoSlipOcr)}
                  onChange={(e) => onToggleAutoSlipOcr?.(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>ตรวจ OCR อัตโนมัติ</span>
              </label>
            </div>

            {slips.length > 0 && (
              <div className="space-y-2">
                {slips.map((slip, idx) => (
                  <div
                    key={slip.id || `${slip.url}_${idx}`}
                    className="flex items-center justify-between gap-3 p-2.5 bg-white border border-slate-200 rounded-md"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative shrink-0">
                        <img
                          src={getRenderableImageUrl(slip.url)}
                          alt={`สลิปโอนเงิน #${idx + 1}`}
                          referrerPolicy="no-referrer"
                          onError={(e) => handleImageError(e, slip.url)}
                          className="w-12 h-12 rounded object-cover border border-slate-200"
                        />
                        {slips.length > 1 && (
                          <span className="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full bg-slate-800 text-white text-[10px] font-bold flex items-center justify-center shadow-xs bv2-num">
                            {idx + 1}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[13px] font-medium text-slate-800 truncate">
                          {slips.length > 1
                            ? `สลิปใบที่ ${idx + 1} (จาก ${slips.length} ใบ)`
                            : 'แนบสลิปโอนเงินเรียบร้อย'}
                        </div>
                        {idx === 0 && draft.slipVerificationStatus === 'verified' ? (() => {
                          const ocrAmt = Number(draft.ocrResult?.amount);
                          const hasOcrAmt = Number.isFinite(ocrAmt) && ocrAmt > 0;
                          const isAmountMatched = !hasOcrAmt || Math.abs(ocrAmt - calc.remainingToPay) < 0.01;
                          return isAmountMatched ? (
                            <div className="inline-flex items-center gap-1 text-[12px] text-emerald-600 font-medium bv2-num">
                              <CheckCircle2 size={13} /> OCR ตรวจยอดตรงกัน: ฿{formatMoney(hasOcrAmt ? ocrAmt : calc.remainingToPay)}
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1 text-[12px] text-amber-600 font-medium bv2-num">
                              <AlertTriangle size={13} /> ยอดสลิป OCR (฿{formatMoney(ocrAmt)}) ไม่ตรงกับยอดบิลปัจจุบัน (฿{formatMoney(calc.remainingToPay)})
                            </div>
                          );
                        })() : (
                          <div className="text-[12px] text-slate-500">พร้อมบันทึกแนบกับใบเสร็จ (ยังไม่ตรวจ OCR)</div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {typeof onVerifySlipOcr === 'function' && (
                        <button
                          type="button"
                          disabled={isVerifyingOcr || isUploadingSlip}
                          onClick={() => onVerifySlipOcr(slip.url)}
                          title="ส่งรูปสลิปนี้ตรวจยอดและเลขที่อ้างอิงด้วย OCR"
                          className="bv2-btn bv2-btn-secondary bv2-btn-sm"
                        >
                          <ScanText size={13} />
                          {isVerifyingOcr ? 'กำลังตรวจ...' : 'ตรวจยอด OCR'}
                        </button>
                      )}
                      <button
                        type="button"
                        className="bv2-btn bv2-btn-ghost-muted bv2-btn-sm"
                        onClick={() =>
                          onRemoveSlip
                            ? onRemoveSlip(idx)
                            : onUpdateDraft({
                                slips: [],
                                slipImage: null,
                                slipUrl: null,
                                slipStoragePath: null,
                                slipVerificationStatus: 'none',
                                ocrResult: null
                              })
                        }
                      >
                        <Trash2 size={14} /> ลบ
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          </div>
        </div>
      </section>

      {/* Sheet 4: Payment Mode & Reference */}
      <section className="bv2-sheet">
        <div className="bv2-sheet-head">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-slate-800">
            <span className="bv2-step-dot">3</span>
            <span>รายละเอียดการชำระเงิน</span>
          </div>
          <span className="text-[11.5px] text-slate-500">เลือกบัญชีรับโอน / เลขพัสดุ</span>
        </div>
        <div className="p-4 sm:px-5 space-y-3.5 max-w-[940px]">

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-[13px] font-medium text-slate-700 mb-1.5">
              โหมดการชำระเงิน <span className="text-red-500">*</span>
            </label>
            <select
              className="bv2-select"
              value={draft.bankAccount}
              onChange={(e) => onPaymentModeChange(e.target.value)}
            >
              {PAYMENT_MODE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {draft.bankAccount === 'CUSTOM' && (
              <input
                type="text"
                className="bv2-input mt-2"
                placeholder="ระบุชื่อธนาคาร / เลขบัญชี..."
                value={draft.customBankAccount || ''}
                onChange={(e) => onUpdateDraft({ customBankAccount: e.target.value })}
              />
            )}
          </div>

          <div>
            <label className="block text-[13px] font-medium text-slate-700 mb-1.5">
              เลขอ้างอิงสลิป / ชำระเงิน
            </label>
            <input
              type="text"
              className="bv2-input bv2-num"
              placeholder="เช่น เลขอ้างอิงสลิปธนาคาร..."
              value={draft.transactionRef}
              onChange={(e) => onUpdateDraft({ transactionRef: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-[13px] font-medium text-slate-700 mb-1.5">
              เลขพัสดุ (Tracking)
            </label>
            <input
              type="text"
              className="bv2-input bv2-num"
              placeholder="เช่น KEX / Flash / ไปรษณีย์..."
              value={draft.trackingNumber || ''}
              onChange={(e) => onUpdateDraft({ trackingNumber: e.target.value })}
            />
          </div>
        </div>

        {/* Cash Change Calculator Strip */}
        {draft.paymentMethod === 'Cash' && (
          <div className="flex items-center gap-2.5 flex-wrap p-3 rounded-md bg-slate-50 border border-slate-200">
            <span className="text-[13px] font-semibold text-slate-700">รับเงินสด (฿):</span>
            <NumericInput
              ref={cashInputRef}
              min={0}
              emitString
              className="bv2-input bv2-input-num"
              style={{ width: '140px' }}
              placeholder={formatMoney(calc.remainingToPay)}
              value={draft.cashReceived}
              onChange={(val) => onUpdateDraft({ cashReceived: val })}
            />
            <button
              type="button"
              className="bv2-btn bv2-btn-secondary bv2-btn-sm"
              onClick={() => onUpdateDraft({ cashReceived: String(calc.remainingToPay) })}
            >
              พอดี
            </button>
            <button
              type="button"
              className="bv2-btn bv2-btn-secondary bv2-btn-sm"
              onClick={() =>
                onUpdateDraft({ cashReceived: String((Number(draft.cashReceived) || 0) + 500) })
              }
            >
              +500
            </button>
            <button
              type="button"
              className="bv2-btn bv2-btn-secondary bv2-btn-sm"
              onClick={() =>
                onUpdateDraft({ cashReceived: String((Number(draft.cashReceived) || 0) + 1000) })
              }
            >
              +1,000
            </button>

            {cashReceivedNum > 0 &&
              (cashDiff < 0 ? (
                <span className="text-[13.5px] font-semibold text-red-600 bv2-num">
                  ขาด ฿{formatMoney(Math.abs(cashDiff))}
                </span>
              ) : (
                <span className="text-[13.5px] font-semibold text-emerald-600 bv2-num">
                  เงินทอน ฿{formatMoney(cashDiff)}
                </span>
              ))}
          </div>
        )}
        </div>
      </section>
    </div>
  );
}
