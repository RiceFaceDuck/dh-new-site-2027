import { Sparkles, Tag, Wallet } from 'lucide-react';
import { formatMoney } from '../../utils/billingV2Formatters';

export default function SummarySlab({
  draft,
  calc,
  onUpdateDraft,
  onOpenPromoModal
}) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_440px] gap-6 items-start">
      {/* Left: Bill Note */}
      <div>
        <label className="block text-[13px] font-medium text-slate-700 mb-1.5">บันทึกย่อ</label>
        <textarea
          className="bv2-textarea"
          rows={4}
          placeholder="เช่น ห่อกันกระแทกหนาพิเศษ, ส่งก่อนบ่าย 3, หมายเหตุท้ายบิล..."
          value={draft.billNote}
          onChange={(e) => onUpdateDraft({ billNote: e.target.value })}
        />
        <div className="text-[12px] text-slate-400 mt-1">จะแสดงในใบเสร็จการขาย A5</div>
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

        {/* R6 + R20: Promotion Box (Default OFF) */}
        <div className="p-2.5 rounded-md bg-white border border-slate-200 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[13px]">
            <span className="font-semibold text-slate-800 inline-flex items-center gap-1.5">
              <Tag size={13} className="text-blue-600" /> โปรโมชันท้ายบิล
            </span>
            <span
              className={`bv2-num font-semibold ${
                calc.promoDiscount > 0 ? 'text-emerald-600' : 'text-slate-600'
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
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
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

        {/* Shipping Fee */}
        <div className="grid grid-cols-[1fr_auto_100px] items-center gap-2 text-[13.5px]">
          <span className="text-slate-600">ค่าธรรมเนียมการจัดส่ง</span>
          <input
            type="number"
            min={0}
            step="any"
            className="bv2-input bv2-input-num"
            style={{ width: '96px', height: '30px' }}
            value={draft.shippingFee}
            onChange={(e) =>
              onUpdateDraft({ shippingFee: Math.max(0, Number(e.target.value) || 0) })
            }
          />
          <span className="text-right bv2-num text-slate-800">{formatMoney(calc.shippingFee)}</span>
        </div>

        {/* R21: Always-visible VAT on Shipping Checkbox */}
        <label
          className={`flex items-center gap-2 text-[12.5px] text-slate-600 select-none ${
            draft.vatType === 'exempt' ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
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
          <div className="flex items-center justify-between text-[13.5px]">
            <span className="text-slate-600">
              ภาษีมูลค่าเพิ่ม (VAT 7% {draft.vatType === 'included' ? 'รวมใน' : 'แยกนอก'})
            </span>
            <span className="bv2-num font-medium text-slate-900">
              {formatMoney(calc.vatAmount)}
            </span>
          </div>
        )}

        {/* Other Fee (Applied AFTER VAT & Shipping per DH Domain Rule — Editable Label like Zoho) */}
        <div className="grid grid-cols-[1fr_auto_100px] items-center gap-2 text-[13.5px]">
          <input
            type="text"
            className="bv2-input text-[12.5px] border-dashed"
            style={{ height: '30px', padding: '0 8px' }}
            placeholder="หักยอดค้าง / เพิ่มค่าประกัน"
            title="ตั้งชื่อรายการปรับยอดได้อิสระ (คำนวณหลัง VAT และค่าจัดส่ง)"
            value={draft.otherFeeName || ''}
            onChange={(e) => onUpdateDraft({ otherFeeName: e.target.value })}
          />
          <input
            type="number"
            step="any"
            className="bv2-input bv2-input-num"
            style={{ width: '96px', height: '30px' }}
            value={draft.otherFeeAmount}
            onChange={(e) => onUpdateDraft({ otherFeeAmount: Number(e.target.value) || 0 })}
          />
          <span
            className={`text-right bv2-num font-medium ${
              calc.otherFeeAmount < 0 ? 'text-red-600' : 'text-slate-800'
            }`}
          >
            {calc.otherFeeAmount < 0 ? '- ' : ''}
            {formatMoney(Math.abs(calc.otherFeeAmount))}
          </span>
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
