import { useState } from 'react';
import { Plus, Settings2, Sparkles, Tag, Wallet, X } from 'lucide-react';
import { formatMoney } from '../../utils/billingV2Formatters';
import NumericInput from './NumericInput';

export default function SummarySlab({
  draft,
  calc,
  onUpdateDraft,
  onUpdateOtherFeeRow,
  onRemoveOtherFeeRow,
  onAddOtherFeeRow,
  onOpenPromoModal,
  onOpenQuickShippingModal
}) {
  const MAX_BILL_NOTES = 3;
  const [showShippingVatOption, setShowShippingVatOption] = useState(false);
  const isShippingVatVisible = showShippingVatOption || Boolean(draft.vatOnShipping);
  const [showAutoShippingOption, setShowAutoShippingOption] = useState(false);
  const isAutoShippingVisible = showAutoShippingOption || Boolean(draft.autoShippingEnabled);
  const noteLines = String(draft.billNote || '').split(/\r?\n/);
  const activeNoteCount = draft.billNote ? noteLines.length : 0;

  const handleBillNoteKeyDown = (e) => {
    if (e.key === 'Enter' && noteLines.length >= MAX_BILL_NOTES) {
      e.preventDefault();
    }
  };

  const handleBillNoteChange = (e) => {
    const raw = e.target.value;
    const clamped = raw.split(/\r?\n/).slice(0, MAX_BILL_NOTES).join('\n');
    onUpdateDraft({ billNote: clamped });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_445px] gap-4 items-start">
      {/* Left: Bill Note Card (Level 1 Sheet) */}
      <div className="bv2-sheet p-4">
        <div className="flex items-center justify-between mb-2">
          <label className="block text-[13px] font-semibold text-slate-800">บันทึกย่อท้ายบิล</label>
          <span
            className={`text-[11.5px] font-medium tabular-nums ${
              activeNoteCount >= MAX_BILL_NOTES ? 'text-amber-600' : 'text-slate-500'
            }`}
          >
            {activeNoteCount}/{MAX_BILL_NOTES} โน้ต
          </span>
        </div>
        <textarea
          className="bv2-textarea leading-relaxed"
          rows={3}
          placeholder={'โน้ต 1: เช่น ห่อกันกระแทกหนาพิเศษ\nโน้ต 2: เช่น ส่งก่อนบ่าย 3\nโน้ต 3: เช่น หมายเหตุท้ายบิล (กด Enter ขึ้นข้อใหม่)'}
          value={draft.billNote}
          onKeyDown={handleBillNoteKeyDown}
          onChange={handleBillNoteChange}
        />
        <div className="text-[12px] text-slate-500 mt-1.5">
          กด Enter เพื่อขึ้นโน้ตใหม่ได้สูงสุด 3 บรรทัด (แสดงในใบเสร็จการขาย A5)
        </div>
      </div>

      {/* Right: Elevated Financial Summary Slab (Level 2 Shadow + Dark Grand Total Bar) */}
      <div className="bv2-summary-slab">
        <div className="p-4 sm:px-5 flex flex-col gap-2.5">
        {/* Subtotal */}
        <div className="flex items-start justify-between gap-3 text-[13.5px]">
          <div>
            <div className="text-slate-600">ผลรวมย่อย</div>
            {draft.vatType === 'included' && (
              <div className="text-[11px] text-slate-400">(รวมภาษี)</div>
            )}
          </div>
          <span className="bv2-num font-semibold text-slate-900">
            {formatMoney(calc.itemSubTotal)}
          </span>
        </div>

        {draft.vatType === 'included' && Number(calc.vatAmount) > 0 && (
          <div className="flex items-center justify-between gap-3 text-[12px] text-violet-600/90 -mt-1.5">
            <span>ถอด VAT 7% แล้ว =</span>
            <span className="bv2-num font-medium">{formatMoney(calc.preVatSubTotal)}</span>
          </div>
        )}

        {/* Manual Bill Discount */}
        <div className="grid grid-cols-[1fr_auto_100px] items-center gap-2 text-[13.5px]">
          <div>
            <div className="text-slate-600">ส่วนลดท้ายบิล</div>
            {draft.vatType === 'included' && calc.manualDiscount > 0 && (
              <div className="text-[11px] text-slate-400 bv2-num">
                (ใช้งานเมื่อ {formatMoney(calc.preVatSubTotal)})
              </div>
            )}
          </div>
          <div className="flex items-center gap-1">
            <NumericInput
              min={0}
              className="bv2-input bv2-input-num"
              style={{ width: '82px', height: '30px' }}
              value={draft.overallDiscount}
              onChange={(val) => onUpdateDraft({ overallDiscount: val })}
            />
            <div className="inline-flex border border-slate-300 rounded overflow-hidden">
              <button
                type="button"
                onClick={() => onUpdateDraft({ overallDiscountType: 'PERCENT' })}
                className={`px-2 h-[30px] text-[12px] font-medium cursor-pointer ${
                  draft.overallDiscountType === 'PERCENT'
                    ? 'bg-blue-600 text-white'
                    : 'bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                %
              </button>
              <button
                type="button"
                onClick={() => onUpdateDraft({ overallDiscountType: 'BAHT' })}
                className={`px-2 h-[30px] text-[12px] font-medium cursor-pointer ${
                  draft.overallDiscountType !== 'PERCENT'
                    ? 'bg-blue-600 text-white'
                    : 'bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                ฿
              </button>
            </div>
          </div>
          <span
            className={`text-right bv2-num font-medium ${
              calc.manualDiscount > 0 ? 'text-red-600' : 'text-slate-700'
            }`}
          >
            {calc.manualDiscount > 0
              ? `- ${formatMoney(
                  draft.vatType === 'included' ? calc.preVatManualDiscount : calc.manualDiscount
                )}`
              : '0.00'}
          </span>
        </div>

        {/* R6 + R20: Promotion Row (Aligned flush with left/right columns, Default OFF) */}
        <div className="py-2 border-y border-slate-200/80 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[13.5px]">
            <span className="text-slate-700 font-medium inline-flex items-center gap-1.5">
              <Tag size={13} className="text-blue-600 shrink-0" /> กิจกรรม และ โปรโมชั่น
            </span>
            <span
              className={`bv2-num font-medium ${
                calc.promoDiscount > 0 ? 'text-emerald-600 font-semibold' : 'text-slate-700'
              }`}
            >
              {calc.promoDiscount > 0 ? `- ${formatMoney(calc.promoDiscount)}` : '0.00'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() =>
                onUpdateDraft({
                  autoPromoEnabled: !draft.autoPromoEnabled,
                  manualPromoId: null,
                  appliedPromoDetails: null
                })
              }
              className={`px-2 py-0.5 rounded text-[11.5px] font-medium border cursor-pointer ${
                draft.autoPromoEnabled
                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {draft.autoPromoEnabled ? 'Auto: เปิด' : 'Auto: ปิด'}
            </button>

            <button
              type="button"
              onClick={onOpenPromoModal}
              className="px-2 py-0.5 rounded text-[11.5px] font-medium bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 cursor-pointer"
            >
              เปลี่ยนโปร
            </button>

            {calc.appliedPromo ? (
              <span className="text-[11.5px] text-emerald-700 font-medium truncate">
                {calc.appliedPromo.title}
              </span>
            ) : (
              <span className="text-[11.5px] text-slate-400">
                {draft.autoPromoEnabled
                  ? 'ยังไม่เข้าเกณฑ์โปรโมชัน'
                  : 'ปิดอัตโนมัติ (กดเปิดหรือเลือกเองได้)'}
              </span>
            )}
          </div>
        </div>

        {/* Shipping Fee + Auto-Shipping Rules Checkbox */}
        <div className="space-y-1.5">
          <div className="grid grid-cols-[1fr_auto_100px] items-center gap-2 text-[13.5px]">
            <span className="text-slate-600">ค่าธรรมเนียมการจัดส่ง</span>
            <NumericInput
              min={0}
              placeholder="0"
              className={`bv2-input bv2-input-num ${
                draft.autoShippingEnabled ? '!bg-emerald-50/70 !border-emerald-300 !text-emerald-800 font-semibold' : ''
              }`}
              style={{ width: '96px', height: '30px' }}
              value={draft.autoShippingEnabled ? calc.shippingFee : draft.shippingFee}
              onChange={(val) => {
                onUpdateDraft({
                  autoShippingEnabled: false,
                  shippingFee: val
                });
              }}
            />
            <span className="text-right bv2-num text-slate-800">{formatMoney(calc.shippingFee)}</span>
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap">
            {!isAutoShippingVisible ? (
              <button
                type="button"
                onClick={() => setShowAutoShippingOption(true)}
                className="text-[11.5px] text-slate-400 hover:text-slate-600 inline-flex items-center gap-1 cursor-pointer select-none"
              >
                <span>+ ตัวเลือกค่าขนส่งอัตโนมัติ</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <label
                  className={`flex items-center gap-2 text-[12px] select-none cursor-pointer ${
                    draft.autoShippingEnabled ? 'text-emerald-700 font-semibold' : 'text-slate-600'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={Boolean(draft.autoShippingEnabled)}
                    onChange={(e) => {
                      const enabled = e.target.checked;
                      onUpdateDraft({
                        autoShippingEnabled: enabled,
                        shippingFee: enabled ? calc.autoShipping?.fee ?? calc.shippingFee : calc.shippingFee
                      });
                    }}
                  />
                  <span>ค่าขนส่งอัตโนมัติ (ดึงกฎจากหลังบ้าน)</span>
                </label>
                {!draft.autoShippingEnabled && (
                  <button
                    type="button"
                    onClick={() => setShowAutoShippingOption(false)}
                    className="text-[11px] text-slate-400 hover:text-slate-600 cursor-pointer select-none"
                  >
                    ซ่อน
                  </button>
                )}
              </div>
            )}

            <div className="flex items-center gap-1.5">
              {draft.autoShippingEnabled && calc.autoShipping?.matchedLabel && (
                <span className="text-[11px] px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 truncate max-w-[140px]">
                  {calc.autoShipping.matchedLabel}
                </span>
              )}
              {onOpenQuickShippingModal && (
                <button
                  type="button"
                  onClick={onOpenQuickShippingModal}
                  className="px-2 py-0.5 rounded text-[11.5px] font-medium bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Settings2 size={12} className="text-blue-600" />
                  ตั้งค่าด่วน
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Collapsible VAT on Shipping Checkbox (auto-expands if enabled) */}
        {!isShippingVatVisible ? (
          <div>
            <button
              type="button"
              onClick={() => setShowShippingVatOption(true)}
              className="text-[11.5px] text-slate-400 hover:text-slate-600 inline-flex items-center gap-1 cursor-pointer select-none"
            >
              <span>+ ตัวเลือก VAT ค่าส่ง</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <label
              className={`flex items-center gap-2 text-[12.5px] select-none transition-colors ${
                draft.vatType === 'exempt'
                  ? 'text-slate-600 opacity-60 cursor-not-allowed'
                  : draft.vatOnShipping
                    ? draft.vatType === 'excluded'
                      ? 'text-blue-700 font-semibold cursor-pointer'
                      : 'text-violet-700 font-semibold cursor-pointer'
                    : 'text-slate-600 cursor-pointer'
              }`}
            >
              <input
                type="checkbox"
                checked={Boolean(draft.vatOnShipping)}
                disabled={draft.vatType === 'exempt'}
                onChange={(e) => onUpdateDraft({ vatOnShipping: e.target.checked })}
              />
              <span>
                {draft.vatType === 'included'
                  ? 'เอา {ค่าส่ง} มาถอด VAT 7% ด้วย'
                  : 'เอา {ค่าส่ง} มา + VAT 7% ด้วย'}
              </span>
            </label>
            {!draft.vatOnShipping && (
              <button
                type="button"
                onClick={() => setShowShippingVatOption(false)}
                className="text-[11px] text-slate-400 hover:text-slate-600 cursor-pointer select-none"
              >
                ซ่อน
              </button>
            )}
          </div>
        )}

        {/* VAT Amount */}
        {draft.vatType !== 'exempt' && (() => {
          const hasVat = Number(calc.vatAmount) > 0;
          return (
            <div
              className={
                hasVat
                  ? `-mx-2.5 px-2.5 py-1.5 flex items-center justify-between text-[13.5px] rounded-md border ${
                      draft.vatType === 'excluded'
                        ? 'bg-blue-50/90 border-blue-200 text-blue-700'
                        : 'bg-violet-50/90 border-violet-200 text-violet-700'
                    }`
                  : 'flex items-center justify-between text-[13.5px] text-slate-600'
              }
            >
              <span className={hasVat ? 'font-semibold' : 'font-normal'}>
                {draft.vatType === 'included'
                  ? 'เอา {ค่าสินค้า} มาถอด VAT 7% ='
                  : 'เอา {ค่าสินค้า} มา + VAT 7% ='}
              </span>
              <span className={`bv2-num ${hasVat ? 'font-bold' : 'font-medium text-slate-700'}`}>
                {draft.vatType === 'excluded' && hasVat ? '+ ' : ''}
                {formatMoney(calc.vatAmount)}
              </span>
            </div>
          );
        })()}

        {/* Other Fee Items (Multi-row, applied AFTER VAT & Shipping per DH Domain Rule) */}
        <div className="space-y-1.5">
          {(Array.isArray(draft.otherFeeItems) && draft.otherFeeItems.length > 0
            ? draft.otherFeeItems
            : [{ id: 'fee_default', name: draft.otherFeeName || '', amount: draft.otherFeeAmount || 0 }]
          ).map((feeRow, feeIdx, feeArr) => {
            const feeAmt = Number(feeRow.amount) || 0;

            return (
              <div
                key={feeRow.id || feeIdx}
                className="grid grid-cols-[1fr_auto_100px] items-center gap-2 text-[13.5px]"
              >
                <div className="relative flex items-center min-w-0">
                  <input
                    type="text"
                    className="bv2-input text-[12.5px] border-dashed pr-6"
                    style={{ height: '30px', padding: '0 24px 0 8px' }}
                    placeholder="หักยอดค้าง / เพิ่มค่าประกัน"
                    title="ตั้งชื่อรายการปรับยอดได้อิสระ (คำนวณหลัง VAT และค่าจัดส่ง)"
                    value={feeRow.name || ''}
                    onChange={(e) => onUpdateOtherFeeRow?.(feeIdx, { name: e.target.value })}
                  />
                  {(feeArr.length > 1 || feeRow.name || feeAmt !== 0) && (
                    <button
                      type="button"
                      onClick={() => onRemoveOtherFeeRow?.(feeIdx)}
                      className="absolute right-1.5 p-0.5 rounded text-slate-400 hover:text-red-600 cursor-pointer"
                      title={feeArr.length <= 1 ? 'ล้างรายการนี้' : 'ลบรายการปรับยอดนี้'}
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
                <NumericInput
                  allowNegative
                  min={undefined}
                  className="bv2-input bv2-input-num"
                  style={{ width: '96px', height: '30px' }}
                  value={feeRow.amount}
                  onChange={(val) =>
                    onUpdateOtherFeeRow?.(feeIdx, { amount: val })
                  }
                />
                <span
                  className={`text-right bv2-num font-medium ${
                    feeAmt < 0 ? 'text-red-600' : 'text-slate-800'
                  }`}
                >
                  {feeAmt < 0 ? '- ' : ''}
                  {formatMoney(Math.abs(feeAmt))}
                </span>
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => onAddOtherFeeRow?.()}
            className="inline-flex items-center gap-1 text-[11.5px] font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
          >
            <Plus size={12} /> เพิ่มรายการปรับยอด (+/-)
          </button>
        </div>

        {/* Customer Wallet Deduction */}
        {calc.maxWallet > 0 && (
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-dashed border-slate-300 text-[13.5px]">
            <label className="inline-flex items-center gap-2 text-emerald-700 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(draft.useWallet)}
                onChange={(e) => onUpdateDraft({ useWallet: e.target.checked })}
              />
              <Wallet size={14} />
              <span>ใช้เงิน Wallet (฿{formatMoney(calc.maxWallet)})</span>
            </label>
            <span className="bv2-num font-semibold text-emerald-700">
              {calc.walletUsed > 0 ? `- ${formatMoney(calc.walletUsed)}` : '0.00'}
            </span>
          </div>
        )}

        </div>

        {/* High-Contrast Grand Net Payable Anchor Bar */}
        <div className="bv2-grand-total-bar">
          <div>
            <div className="text-[14px] font-semibold text-slate-200">ผลรวมสุทธิที่ต้องชำระ (฿)</div>
            {calc.earnedPoints > 0 && (
              <div className="inline-flex items-center gap-1 text-[11.5px] text-emerald-400 font-medium mt-0.5 bv2-num">
                <Sparkles size={11} /> ได้รับแต้มสะสม +{calc.earnedPoints.toLocaleString()} แต้ม
              </div>
            )}
          </div>
          <span className="text-[22px] font-bold text-white bv2-num tracking-tight">
            {formatMoney(calc.remainingToPay)}
          </span>
        </div>
      </div>
    </div>
  );
}
