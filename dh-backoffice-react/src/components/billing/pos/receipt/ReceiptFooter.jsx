import { QrCode } from 'lucide-react';
import { convertToThaiBahtText } from 'dh-shared/src/utils/formatters';

export default function ReceiptFooter({
    _thaiBahtText,
    billNote,
    _itemSubTotal = 0,
    _promoDiscount = 0,
    _manualDiscount = 0,
    _manualDiscountType = '',
    _manualDiscountValue = 0,
    _otherFeeAmount = 0,
    _otherFeeName = '',
    _otherFeeItems = null,
    _shippingFee = 0,
    _walletUsed = 0,
    _netTotal = 0,
    _payableTotal = null,
    vatBreakdown = null,
    staffName,
    appliedPromoDetails,
    totalItemsCount = 0,
    totalQtyCount = 0,
    _vatOnShipping = false,
    bankAccountDisplay = '',
    bankAccountLabel = 'รับโอนเข้าบัญชี',
    paymentLogoUrl = '',
    paymentTone = 'transfer',
    copySlipUrl = '',
    terms = ''
}) {
    const round2 = (val) => Math.round(Number(val || 0) * 100) / 100;
    const effectivePayableTotal = _payableTotal !== null && _payableTotal !== undefined
        ? Math.max(0, round2(_payableTotal))
        : Math.max(0, round2(Number(_netTotal || 0) - Number(_walletUsed || 0)));

    const thaiBaht = _thaiBahtText && (_thaiBahtText !== 'ศูนย์บาทถ้วน' || effectivePayableTotal === 0)
        ? _thaiBahtText 
        : convertToThaiBahtText(effectivePayableTotal);

    const isVatIncluded = vatBreakdown?.vatType === 'included' || vatBreakdown?.vatType === 'รวม VAT';
    const isVatExcluded = vatBreakdown?.vatType === 'excluded' || vatBreakdown?.vatType === 'แยก VAT';
    const vatRate = vatBreakdown?.vatRate || 7;
    const vatLabel = (isVatIncluded || isVatExcluded)
        ? `ภาษี VAT ${vatRate}%`
        : `ภาษี VAT ${vatRate}% (ไม่มี VAT)`;
    const vatMultiplier = 1 + vatRate / 100;
    const productNetForRatio = Math.max(0, round2(_itemSubTotal - _promoDiscount - _manualDiscount));
    const taxableProductNet = vatBreakdown?.taxableProductNet ?? (isVatIncluded ? productNetForRatio : 0);
    const taxableRatio = productNetForRatio > 0
        ? Math.min(1, Math.max(0, taxableProductNet / productNetForRatio))
        : 0;

    const extractPortionPreVat = (amt) => {
        if (!isVatIncluded || amt <= 0 || taxableRatio <= 0 || vatRate <= 0) return amt;
        if (taxableRatio >= 0.9999) return round2(amt / vatMultiplier);
        return round2(amt - ((amt * taxableRatio) * vatRate) / (100 + vatRate));
    };

    const displaySubTotal = extractPortionPreVat(_itemSubTotal);
    const displayPromoDiscount = extractPortionPreVat(_promoDiscount);
    const displayManualDiscount = extractPortionPreVat(_manualDiscount);

    // Shipping display aligned with VAT mode so every line sums cleanly to netTotal:
    // - included + vatOnShipping: extract pre-VAT shipping (matching pre-VAT subtotal/discounts + VAT row)
    // - excluded + vatOnShipping: show pre-VAT _shippingFee (VAT on shipping is already inside vatAmount row)
    // - exempt or !vatOnShipping: show _shippingFee as-is
    let displayShipping = _shippingFee;
    if (isVatIncluded && _vatOnShipping && _shippingFee > 0 && vatRate > 0) {
        displayShipping = vatBreakdown?.shippingBase !== undefined
            ? vatBreakdown.shippingBase
            : round2(_shippingFee / vatMultiplier);
    }

    const vatAmount = vatBreakdown?.vatAmount || 0;
    const showVatRow = (isVatIncluded || isVatExcluded) && vatAmount > 0;

    let promoLabel = 'ส่วนลด (โปรโมชั่น)';
    if (appliedPromoDetails) {
        const title = appliedPromoDetails.title || appliedPromoDetails.name || '';
        const promoType = String(appliedPromoDetails.type || appliedPromoDetails.discountType || '').toUpperCase();
        const promoVal = Number(appliedPromoDetails.value || appliedPromoDetails.discountValue || appliedPromoDetails.amount || 0);
        let tag = '';
        if (promoType.includes('PERCENT') || (promoVal > 0 && promoVal <= 100 && (!promoType || promoType.includes('PERCENT')))) {
            tag = `(-${promoVal}%)`;
        } else if (promoVal > 0) {
            tag = `(-${promoVal}฿)`;
        }
        if (title) {
            promoLabel = `ส่วนลด ${title} ${tag}`.trim();
        } else if (tag) {
            promoLabel = `ส่วนลด (โปรโมชั่น) ${tag}`.trim();
        }
    }

    let manualDiscountLabel = 'ส่วนลด ท้ายบิล';
    if (displayManualDiscount > 0) {
        const fmtDiscountVal = (val) => Number(val || 0).toLocaleString('th-TH', { maximumFractionDigits: 2 });
        if (_manualDiscountType === 'PERCENT' && _manualDiscountValue > 0) {
            manualDiscountLabel = `ส่วนลด ท้ายบิล (ลด ${fmtDiscountVal(_manualDiscountValue)}%)`;
        } else {
            const bahtVal = _manualDiscountValue > 0 ? _manualDiscountValue : displayManualDiscount;
            manualDiscountLabel = `ส่วนลด ท้ายบิล (ลด ${fmtDiscountVal(bahtVal)} บาท)`;
        }
    }

    const DEFAULT_UNBOXING_NOTE = '⚠️กรุณาทดสอบสินค้าให้เรียบร้อย ก่อนลอกฟิลม์ และ อย่าทำลายแพ็คเกจจิ้ง จะทำให้ไม่สามารถคืนสินค้าได้⚠️';
    const customBillNoteLines = typeof billNote === 'string'
        ? billNote
            .split(/\r?\n/)
            .map((line) => line.replace(/\[บันทึกโดยระบบอัตโนมัติ\]/g, '').trim())
            .filter(Boolean)
            .slice(0, 3)
        : [];
    const billNoteLines = customBillNoteLines.length > 0 ? customBillNoteLines : [DEFAULT_UNBOXING_NOTE];

    const paymentCalloutStyle = (() => {
        if (paymentTone === 'cash') {
            return {
                box: 'bg-emerald-50/80 border-l-[3px] border-l-emerald-600',
                label: 'text-emerald-800',
                value: 'text-slate-900'
            };
        }
        if (paymentTone === 'credit' || paymentTone === 'unpaid' || bankAccountLabel === 'สถานะการชำระเงิน') {
            return {
                box: 'bg-amber-50/85 border-l-[3px] border-l-amber-600',
                label: 'text-amber-900',
                value: 'text-amber-950'
            };
        }
        return {
            box: 'bg-blue-50/75 border-l-[3px] border-l-blue-700',
            label: 'text-blue-800',
            value: 'text-slate-900'
        };
    })();

    return (
        <>
            {/* Summary: Clean & Airy (No Nested Boxes) */}
            <div className="border-t border-slate-200 pt-2.5 mb-3.5">
                <div className="flex justify-between items-start gap-4">
                    <div className="flex-1 flex flex-col gap-2 min-w-0">
                        <div className="bg-slate-50 rounded-[4px] px-2.5 py-1.5 text-center">
                            <span className="font-medium text-[11.5px] text-slate-900 leading-snug">
                                ({thaiBaht})
                            </span>
                        </div>
                        {bankAccountDisplay && (
                            <div className={`receipt-payment-callout rounded-[4px] px-2 py-1 flex items-center gap-2 ${paymentCalloutStyle.box}`}>
                                {paymentLogoUrl && (
                                    <img
                                        src={paymentLogoUrl}
                                        alt={bankAccountDisplay}
                                        loading="eager"
                                        decoding="sync"
                                        className="w-6 h-6 object-contain shrink-0"
                                    />
                                )}
                                <div className="min-w-0 flex-1">
                                    <span className={`block font-semibold text-[9px] leading-none mb-0.5 ${paymentCalloutStyle.label}`}>
                                        {bankAccountLabel}
                                    </span>
                                    <span className={`block font-bold text-[12.5px] leading-tight break-words ${paymentCalloutStyle.value}`}>
                                        {bankAccountDisplay}
                                    </span>
                                </div>
                            </div>
                        )}
                        {billNoteLines.length > 0 && (
                            <div className="border-l-[2.5px] border-amber-500 pl-2.5 py-0.5 text-[10px] font-normal text-slate-800 leading-[1.35]">
                                <span className="block font-semibold text-[9.5px] text-slate-900 mb-0.5">หมายเหตุ</span>
                                {billNoteLines.length === 1 ? (
                                    <p className="break-words">{billNoteLines[0]}</p>
                                ) : (
                                    <ul className="space-y-0.5 m-0 p-0 list-none">
                                        {billNoteLines.map((line, idx) => (
                                            <li key={idx} className="flex items-start gap-1.5 break-words">
                                                <span className="text-amber-500 font-semibold leading-[1.35] shrink-0">•</span>
                                                <span className="min-w-0 break-words">{line}</span>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        )}
                    </div>

                    <div className="w-[260px] shrink-0">
                        <table className="w-full text-[11px] border-collapse">
                            <tbody>
                                <tr className={displaySubTotal === 0 ? 'text-slate-600' : ''}>
                                    <td className={`py-[2.5px] px-0.5 font-normal whitespace-nowrap ${displaySubTotal === 0 ? 'text-slate-600' : 'text-slate-800'}`}>
                                        รวมเงินสินค้า{' '}
                                        <span className="text-[9.5px] text-slate-700 font-normal">
                                            ({totalItemsCount} รายการ {totalQtyCount} ชิ้น)
                                        </span>
                                    </td>
                                    <td className={`py-[2.5px] px-0.5 text-right whitespace-nowrap ${displaySubTotal === 0 ? 'font-normal text-slate-600' : 'font-medium text-slate-900'}`}>
                                        {displaySubTotal.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                                    </td>
                                </tr>
                                <tr>
                                    <td className={`py-[2.5px] px-0.5 font-normal ${displayPromoDiscount > 0 ? 'text-red-600' : 'text-slate-600'}`}>
                                        {promoLabel}
                                    </td>
                                    <td className={`py-[2.5px] px-0.5 text-right whitespace-nowrap ${displayPromoDiscount > 0 ? 'font-medium text-red-600' : 'font-normal text-slate-600'}`}>
                                        {displayPromoDiscount > 0 ? `- ${displayPromoDiscount.toLocaleString('th-TH', { minimumFractionDigits: 2 })}` : '0.00'}
                                    </td>
                                </tr>
                                <tr>
                                    <td className={`py-[2.5px] px-0.5 font-normal ${displayManualDiscount > 0 ? 'text-red-600' : 'text-slate-600'}`}>
                                        {manualDiscountLabel}
                                    </td>
                                    <td className={`py-[2.5px] px-0.5 text-right whitespace-nowrap ${displayManualDiscount > 0 ? 'font-medium text-red-600' : 'font-normal text-slate-600'}`}>
                                        {displayManualDiscount > 0 ? `- ${displayManualDiscount.toLocaleString('th-TH', { minimumFractionDigits: 2 })}` : '0.00'}
                                    </td>
                                </tr>
                                <tr>
                                    <td className={`py-[2.5px] px-0.5 font-normal ${displayShipping > 0 ? 'text-slate-800' : 'text-slate-600'}`}>
                                        ค่าส่ง {_vatOnShipping ? '(รวม VAT)' : ''}
                                    </td>
                                    <td className={`py-[2.5px] px-0.5 text-right whitespace-nowrap ${displayShipping > 0 ? 'font-medium text-slate-900' : 'font-normal text-slate-600'}`}>
                                        {displayShipping > 0 ? displayShipping.toLocaleString('th-TH', { minimumFractionDigits: 2 }) : '0.00'}
                                    </td>
                                </tr>
                                {showVatRow && (
                                    <tr>
                                        <td className="py-[3px] px-0.5 font-normal text-slate-800">
                                            {vatLabel}
                                        </td>
                                        <td className="py-[3px] px-0.5 text-right whitespace-nowrap font-medium text-slate-900">
                                            {`+ ${vatAmount.toLocaleString('th-TH', { minimumFractionDigits: 2 })}`}
                                        </td>
                                    </tr>
                                )}
                                {Array.isArray(_otherFeeItems) && _otherFeeItems.some((f) => Number(f?.amount || 0) !== 0) ? (
                                    _otherFeeItems
                                        .filter((f) => Number(f?.amount || 0) !== 0)
                                        .map((f, fIdx) => {
                                            const amt = Number(f.amount || 0);
                                            return (
                                                <tr key={f.id || fIdx}>
                                                    <td className={`py-[2.5px] px-0.5 font-normal ${amt < 0 ? 'text-red-600' : 'text-slate-800'}`}>
                                                        {f.name || (amt < 0 ? 'หักยอดอื่นๆ' : 'ยอดอื่นๆ')}
                                                    </td>
                                                    <td className={`py-[2.5px] px-0.5 text-right font-medium whitespace-nowrap ${amt < 0 ? 'text-red-600' : 'text-slate-900'}`}>
                                                        {`${amt > 0 ? '+ ' : '- '}${Math.abs(amt).toLocaleString('th-TH', { minimumFractionDigits: 2 })}`}
                                                    </td>
                                                </tr>
                                            );
                                        })
                                ) : (
                                    <tr>
                                        <td className={`py-[2.5px] px-0.5 font-normal ${_otherFeeAmount < 0 ? 'text-red-600' : _otherFeeAmount > 0 ? 'text-slate-800' : 'text-slate-600'}`}>
                                            {_otherFeeName || (_otherFeeAmount < 0 ? 'หักยอดอื่นๆ' : 'ยอดอื่นๆ')}
                                        </td>
                                        <td className={`py-[2.5px] px-0.5 text-right whitespace-nowrap ${_otherFeeAmount < 0 ? 'font-medium text-red-600' : _otherFeeAmount > 0 ? 'font-medium text-slate-900' : 'font-normal text-slate-600'}`}>
                                            {_otherFeeAmount !== 0 
                                                ? `${_otherFeeAmount > 0 ? '+ ' : '- '}${Math.abs(_otherFeeAmount).toLocaleString('th-TH', { minimumFractionDigits: 2 })}` 
                                                : '0.00'}
                                        </td>
                                    </tr>
                                )}
                                <tr>
                                    <td className={`py-[2.5px] px-0.5 font-normal ${_walletUsed > 0 ? 'text-red-600' : 'text-slate-600'}`}>
                                        หักยอดค้าง
                                    </td>
                                    <td className={`py-[2.5px] px-0.5 text-right whitespace-nowrap ${_walletUsed > 0 ? 'font-medium text-red-600' : 'font-normal text-slate-600'}`}>
                                        {_walletUsed > 0 ? `- ${_walletUsed.toLocaleString('th-TH', { minimumFractionDigits: 2 })}` : '0.00'}
                                    </td>
                                </tr>
                                <tr className="border-t-[1.5px] border-t-slate-900 bg-emerald-50 border-b border-b-emerald-200">
                                    <td className="py-1.5 pl-2 font-semibold text-[11.5px] text-slate-900 whitespace-nowrap">
                                        ยอดสุทธิ (ต้องจ่ายชำระ)
                                    </td>
                                    <td className="py-1.5 pr-2 text-right whitespace-nowrap">
                                        <span className="text-[16px] text-emerald-700 font-bold">
                                            {effectivePayableTotal.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                                        </span>
                                        <span className="text-[10.5px] font-medium text-slate-800 ml-1">บาท</span>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Terms */}
            <div className="border-t border-dashed border-slate-300 pt-2 pb-1 mb-2">
                <p className="text-[9.5px] leading-relaxed text-slate-800 font-normal whitespace-pre-line break-words">
                    {typeof terms === 'string' && terms.trim()
                        ? terms.trim()
                        : '* คืนสินค้าได้ใน 7 วันหากไม่ผ่านการใช้งาน/ดัดแปลง สินค้าพร้อมกล่อง/บิลต้องอยู่ในสภาพสมบูรณ์ การโอนเงินผิดบัญชีบริษัทไม่รับผิดชอบทุกกรณี'}
                </p>
            </div>

            {/* Signatures (+ Copy-Only Transfer Slip between signatures when printing copy page) */}
            <div className={`flex justify-between items-end px-4 mt-auto pt-5 receipt-signatures-row ${copySlipUrl ? 'has-copy-slip' : ''}`}>
                <div className="text-center w-36 shrink-0 receipt-sig-col">
                    <div className="border-b border-slate-600 mb-1.5"></div>
                    <p className="text-[10px] font-medium text-slate-800">ผู้รับเงิน / พนักงาน</p>
                    <p className="text-[10px] font-medium text-blue-700 mt-0.5 leading-none">{staffName}</p>
                </div>
                {copySlipUrl && (
                    <div className="receipt-copy-slip hidden mx-2 shrink-0">
                        <img
                            src={copySlipUrl}
                            alt="สลิปการโอน"
                            referrerPolicy="no-referrer"
                            loading="eager"
                            decoding="sync"
                            className="max-w-[46mm] max-h-[54mm] w-auto h-auto object-contain border border-slate-300 rounded-[2px] bg-white"
                        />
                    </div>
                )}
                <div className="text-center w-36 shrink-0 receipt-sig-col">
                    <div className="border-b border-slate-600 mb-1.5"></div>
                    <p className="text-[10px] font-medium text-slate-800">ผู้รับสินค้า / ลูกค้า</p>
                    <p className="text-[9px] font-normal text-slate-600 mt-0.5">วันที่ ......../......../........</p>
                </div>
            </div>

            {/* QR Internal */}
            <div className="absolute bottom-4 right-4 opacity-[0.08] pointer-events-none">
                <QrCode size={26}/>
            </div>
        </>
    );
}
