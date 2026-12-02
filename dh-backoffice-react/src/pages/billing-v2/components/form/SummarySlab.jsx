import { Plus, Sparkles, Tag, Wallet, X } from 'lucide-react';
import { formatMoney } from '../../utils/billingV2Formatters';

export default function SummarySlab({
  draft,
  calc,
  onUpdateDraft,
  onOpenPromoModal
}) {
  const MAX_BILL_NOTES = 3;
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
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_440px] gap-6 items-start">
      {/* Left: Bill Note (Up to 3 lines via Enter) */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="block text-[13px] font-medium text-slate-700">บันทึกย่อ</label>
          <span
            className={`text-[11.5px] font-medium tabular-nums ${
              activeNoteCount >= MAX_BILL_NOTES ? 'text-amber-600' : 'text-slate-400'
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
        <div className="text-[12px] text-slate-400 mt-1">
          กด Enter เพื่อขึ้นโน้ตใหม่ได้สูงสุด 3 บรรทัด (แสดงในใบเสร็จการขาย A5)
        </div>
      </div>

      {/* Right: Soft Summary Slab (#F8FAFC) */}
      <div className="bv2-summary-slab">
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
            <input
              type="number"
              min={0}
              step="any"
              className="bv2-input bv2-input-num"
              style={{ width: '82px', height: '30px' }}
              value={draft.overallDiscount}
              onChange={(e) =>
                onUpdateDraft({ overallDiscount: Math.max(0, Number(e.target.value) || 0) })
              }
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
            <input
              type="number"
              min={0}
              step="any"
              placeholder="0"
              className={`bv2-input bv2-input-num ${
                draft.autoShippingEnabled ? '!bg-emerald-50/70 !border-emerald-300 !text-emerald-800 font-semibold' : ''
              }`}
              style={{ width: '96px', height: '30px' }}
              value={draft.autoShippingEnabled ? calc.shippingFee : draft.shippingFee}
              onChange={(e) => {
                const raw = e.target.value;
                onUpdateDraft({
                  autoShippingEnabled: false,
                  shippingFee: raw === '' ? '' : Math.max(0, Number(raw) || 0)
                });
              }}
            />
            <span className="text-right bv2-num text-slate-800">{formatMoney(calc.shippingFee)}</span>
          </div>

          <label
            className={`flex items-center justify-between gap-2 text-[12px] select-none cursor-pointer ${
              draft.autoShippingEnabled ? 'text-emerald-700 font-semibold' : 'text-slate-600'
            }`}
          >
            <span className="inline-flex items-center gap-2">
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
            </span>
            {draft.autoShippingEnabled && calc.autoShipping?.matchedLabel && (
              <span className="text-[11px] px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 truncate max-w-[160px]">
                {calc.autoShipping.matchedLabel}
              </span>
            )}
          </label>
        </div>

        {/* R21: Always-visible VAT on Shipping Checkbox */}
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
            คิด VAT 7% รวมค่าจัดส่ง
            {draft.vatType === 'exempt' ? ' (เปิดโหมด VAT ด้านบนก่อน)' : ''}
          </span>
        </label>

        {/* VAT Amount */}
        {draft.vatType !== 'exempt' && (
          <div
            className={`-mx-2.5 px-2.5 py-1.5 flex items-center justify-between text-[13.5px] rounded-md border ${
              draft.vatType === 'excluded'
                ? 'bg-blue-50/90 border-blue-200 text-blue-700'
                : 'bg-violet-50/90 border-violet-200 text-violet-700'
            }`}
          >
            <span className="font-semibold">
              ภาษีมูลค่าเพิ่ม (VAT 7% {draft.vatType === 'included' ? 'รวมใน' : 'แยกนอก'})
            </span>
            <span className="bv2-num font-bold">
              {draft.vatType === 'excluded' && calc.vatAmount > 0 ? '+ ' : ''}
              {formatMoney(calc.vatAmount)}
            </span>
          </div>
        )}

        {/* Other Fee Items (Multi-row, applied AFTER VAT & Shipping per DH Domain Rule) */}
        <div className="space-y-1.5">
          {(Array.isArray(draft.otherFeeItems) && draft.otherFeeItems.length > 0
            ? draft.otherFeeItems
            : [{ id: 'fee_default', name: draft.otherFeeName || '', amount: draft.otherFeeAmount || 0 }]
          ).map((feeRow, feeIdx, feeArr) => {
            const feeAmt = Number(feeRow.amount) || 0;
            const updateFeeRow = (patch) => {
              const next = feeArr.map((r, i) => (i === feeIdx ? { ...r, ...patch } : r));
              const sumAmt = Math.round(next.reduce((s, r) => s + (Number(r.amount) || 0), 0) * 100) / 100;
              const joinedName = next.map((r) => String(r.name || '').trim()).filter(Boolean).join(', ');
              onUpdateDraft({ otherFeeItems: next, otherFeeAmount: sumAmt, otherFeeName: joinedName });
            };
            const removeFeeRow = () => {
              const next =
                feeArr.length <= 1
                  ? [{ id: `fee_${Date.now()}`, name: '', amount: 0 }]
                  : feeArr.filter((_, i) => i !== feeIdx);
              const sumAmt = Math.round(next.reduce((s, r) => s + (Number(r.amount) || 0), 0) * 100) / 100;
              const joinedName = next.map((r) => String(r.name || '').trim()).filter(Boolean).join(', ');
              onUpdateDraft({ otherFeeItems: next, otherFeeAmount: sumAmt, otherFeeName: joinedName });
            };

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
                    onChange={(e) => updateFeeRow({ name: e.target.value })}
                  />
                  {(feeArr.length > 1 || feeRow.name || feeAmt !== 0) && (
                    <button
                      type="button"
                      onClick={removeFeeRow}
                      className="absolute right-1.5 p-0.5 rounded text-slate-400 hover:text-red-600 cursor-pointer"
                      title={feeArr.length <= 1 ? 'ล้างรายการนี้' : 'ลบรายการปรับยอดนี้'}
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
                <input
                  type="number"
                  step="any"
                  className="bv2-input bv2-input-num"
                  style={{ width: '96px', height: '30px' }}
                  value={feeRow.amount}
                  onChange={(e) => updateFeeRow({ amount: Number(e.target.value) || 0 })}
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
            onClick={() => {
              const cur =
                Array.isArray(draft.otherFeeItems) && draft.otherFeeItems.length > 0
                  ? draft.otherFeeItems
                  : [{ id: 'fee_default', name: draft.otherFeeName || '', amount: draft.otherFeeAmount || 0 }];
              onUpdateDraft({
                otherFeeItems: [
                  ...cur,
                  { id: `fee_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, name: '', amount: 0 }
                ]
              });
            }}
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

        {/* Grand Net Payable */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-300">
          <div>
            <div className="text-[15px] font-semibold text-slate-900">ผลรวมสุทธิ (฿)</div>
            {calc.earnedPoints > 0 && (
              <div className="inline-flex items-center gap-1 text-[11.5px] text-amber-600 font-medium mt-0.5 bv2-num">
                <Sparkles size={11} /> ได้รับแต้มสะสม +{calc.earnedPoints.toLocaleString()} แต้ม
              </div>
            )}
          </div>
          <span className="text-[20px] font-bold text-slate-900 bv2-num">
            {formatMoney(calc.remainingToPay)}
          </span>
        </div>
      </div>
    </div>
  );
}
