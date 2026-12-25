import { useState } from 'react';
import { Calendar, Truck, Store, Phone, Copy, Check } from 'lucide-react';

export default function ReceiptHeader({ 
    orderId, 
    displayName, 
    displayPhone, 
    customer, 
    format, 
    orderData, 
    fulfillmentType, 
    data,
    pageIndex = 1,
    totalPages = 1
}) {
    const [copiedName, setCopiedName] = useState(false);

    const handleCopyName = async () => {
        if (!displayName) return;
        try {
            await navigator.clipboard.writeText(displayName);
        } catch {
            const ta = document.createElement('textarea');
            ta.value = displayName;
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
        }
        setCopiedName(true);
        setTimeout(() => setCopiedName(false), 1500);
    };

    const rawVatType = String(data?.vatType || orderData?.vatType || '').trim().toLowerCase();
    const isExplicitExempt = rawVatType === 'exempt' || rawVatType === 'none' || rawVatType === 'ไม่มี vat';
    const rawVatAmount =
        data?.vatAmount ??
        data?.totals?.vatAmount ??
        data?.totals?.vat ??
        data?.summary?.vatAmount ??
        data?.summary?.vat ??
        orderData?.vatAmount ??
        orderData?.totals?.vatAmount ??
        orderData?.totals?.vat ??
        orderData?.summary?.vatAmount ??
        orderData?.summary?.vat;
    const vatAmount = Number(rawVatAmount || 0);
    const hasExplicitZeroVat = rawVatAmount !== undefined && rawVatAmount !== null && vatAmount <= 0;
    const isTaxInvoice =
        vatAmount > 0 ||
        (!hasExplicitZeroVat &&
            !isExplicitExempt &&
            (rawVatType === 'included' ||
                rawVatType === 'excluded' ||
                rawVatType === 'รวม vat' ||
                rawVatType === 'แยก vat' ||
                Boolean(data?.isTaxInvoice || orderData?.isTaxInvoice || customer?.taxInvoiceNeeded)));
    const trackingNumber = data?.trackingNumber || data?.trackingNo || data?.shippingTracking || data?.shippingDetails?.trackingNumber || orderData?.trackingNumber || orderData?.trackingNo || orderData?.shippingTracking || orderData?.shippingDetails?.trackingNumber;
    const courierName = data?.courier || data?.shippingMethod || orderData?.courier || orderData?.shippingMethod;
    const resolveSafeText = (val) => {
        if (!val) return '';
        if (typeof val === 'string' || typeof val === 'number') return String(val).trim();
        if (typeof val === 'object') {
            return String(val.taxId || val.number || val.value || val.branch || val.name || '').trim();
        }
        return '';
    };
    const customerTaxId = resolveSafeText(customer?.taxId || customer?.taxInvoice?.taxId || data?.taxId || data?.taxInvoice?.taxId || orderData?.customer?.taxId || orderData?.taxInvoice?.taxId || orderData?.taxId);
    const customerBranch = resolveSafeText(customer?.branch || customer?.taxInvoice?.branch || data?.branch || data?.taxInvoice?.branch || orderData?.customer?.branch || orderData?.taxInvoice?.branch);
    const contactPerson = customer?.contactName || customer?.firstName || orderData?.customer?.contactName || orderData?.contactName || data?.contactName || '';
    const customerCode = resolveSafeText(
        customer?.accountId ||
        customer?.customerCode ||
        data?.customerCode ||
        data?.accountId ||
        orderData?.customer?.accountId ||
        orderData?.customer?.customerCode ||
        orderData?.customerCode ||
        orderData?.accountId
    );
    const receiptDateDisplay = (() => {
        const rawIso = data?.receiptDate || data?.date || orderData?.receiptDate || orderData?.date;
        if (typeof rawIso === 'string') {
            const m = rawIso.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
            if (m) {
                return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toLocaleDateString('th-TH');
            }
        }
        if (orderData?.createdAt?.toDate) return orderData.createdAt.toDate().toLocaleDateString('th-TH');
        if (orderData?.createdAt?.seconds) return new Date(orderData.createdAt.seconds * 1000).toLocaleDateString('th-TH');
        if (typeof orderData?.createdAt === 'number') return new Date(orderData.createdAt).toLocaleDateString('th-TH');
        return new Date().toLocaleDateString('th-TH');
    })();

    const fullAddressText = (() => {
        if (format !== 'full') return '';
        const addr = customer?.address || customer?.fullAddress || data?.customerAddress || data?.shippingAddress || data?.address || orderData?.customerAddress || orderData?.shippingAddress || orderData?.address;
        if (!addr) return '';
        if (typeof addr === 'string') return addr.trim();
        if (typeof addr === 'object') {
            return (addr.fullAddress || [
                addr.addressLine || addr.address,
                addr.subDistrict ? `ต.${addr.subDistrict}` : '',
                addr.district ? `อ.${addr.district}` : '',
                addr.province ? `จ.${addr.province}` : '',
                addr.postalCode || addr.zipCode
            ].filter(Boolean).join(' ')).trim();
        }
        return '';
    })();

    return (
        <>
            {/* Header: Clean & Single-Line Contact */}
            <div className="flex justify-between items-start gap-3 border-b-[1.5px] border-slate-900 pb-2.5 mb-2.5">
                <div className="flex gap-3 items-center min-w-0">
                    <img src="/dh-logo.png" alt="Logo" className="h-[30px] w-auto object-contain shrink-0" loading="eager" decoding="sync" />
                    <div className="min-w-0">
                        <h1 className="font-bold text-[15px] leading-tight text-slate-900">บริษัท ดีเอช โน๊ตบุ๊ค จำกัด</h1>
                        <p className="text-[10px] text-slate-800 font-normal whitespace-nowrap mt-0.5">
                            dhnotebook.com | Line: @dhnotebook | 087-5153122
                        </p>
                    </div>
                </div>
                <div className="text-right shrink-0">
                    <h2 className="font-semibold text-[12.5px] bg-emerald-50 text-slate-800 border border-emerald-200 px-3 py-0.5 rounded-[4px] leading-snug inline-block">
                        {isTaxInvoice ? 'ใบส่งของ' : 'ใบเสร็จรับเงิน'}
                    </h2>
                    <p className="font-bold text-[18px] leading-none tracking-tight tabular-nums text-slate-900 mt-2">
                        {orderId || 'DRAFT'}
                    </p>
                    {totalPages > 1 && (
                        <p className="text-[10px] font-normal text-slate-700 mt-0.5">
                            แผ่นที่ {pageIndex}/{totalPages}
                        </p>
                    )}
                </div>
            </div>

            {/* Info Grid: 2 Columns */}
            <div className="grid grid-cols-[1fr_auto] gap-2.5 mb-3 bg-slate-50 px-3 py-2 rounded-[4px] border border-slate-200">
                <div className="min-w-0">
                    <div className="flex items-center gap-2.5 mb-0.5">
                        <p className="text-[9.5px] font-medium text-slate-700 uppercase shrink-0">
                            ผู้รับสินค้า
                            {customerCode && (
                                <span className="ml-1 font-mono tracking-widest text-slate-800">({customerCode})</span>
                            )}
                        </p>
                        {displayPhone && (
                            <p className="font-medium text-[10.5px] text-blue-700 flex items-center gap-1 truncate">
                                <Phone size={10} className="shrink-0"/> {displayPhone}
                            </p>
                        )}
                    </div>
                    <p
                        onClick={handleCopyName}
                        title="คลิกเพื่อคัดลอกชื่อลูกค้า"
                        className="group font-semibold text-[12.5px] text-slate-900 leading-snug truncate inline-flex items-center gap-1.5 max-w-full cursor-pointer hover:text-blue-700 transition-colors"
                    >
                        <span className="truncate">{displayName}</span>
                        {displayName && (
                            copiedName ? (
                                <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-emerald-600 shrink-0 print:hidden">
                                    <Check size={11} /> คัดลอกแล้ว
                                </span>
                            ) : (
                                <Copy size={11} className="text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity shrink-0 print:hidden" />
                            )
                        )}
                    </p>
                    {contactPerson && contactPerson !== displayName && (
                        <p className="text-[10px] text-slate-800 font-normal truncate mt-0.5">ผู้ติดต่อ: {contactPerson}</p>
                    )}
                    {fullAddressText && (
                        <p className="text-[10px] text-slate-800 font-normal leading-snug mt-0.5 break-words">{fullAddressText}</p>
                    )}
                    {format === 'full' && customerTaxId && (
                        <p className="text-[10px] text-slate-800 font-medium mt-0.5">
                            TAX ID: <span className="font-mono">{customerTaxId}</span> {customerBranch ? `(${customerBranch})` : ''}
                        </p>
                    )}
                </div>
                <div className="text-right border-l pl-2.5 border-slate-200 shrink-0">
                    <p className="font-medium text-[11.5px] text-slate-900 flex items-center justify-end gap-1"><Calendar size={10}/> {receiptDateDisplay}</p>
                    <div className="mt-1.5 flex items-center justify-end gap-1.5 flex-wrap">
                        <div className="inline-flex items-center gap-1 px-2 py-0.5 bg-white border border-slate-300 rounded-[3px] font-medium text-[9.5px] text-slate-900 uppercase">
                            {fulfillmentType === 'Delivery' ? (
                                <><Truck size={10}/> {courierName || 'Delivery'}</>
                            ) : (
                                <><Store size={10}/> {fulfillmentType === 'ZeerBranch' ? 'ZEER' : 'หน้าร้าน'}</>
                            )}
                        </div>
                        {isTaxInvoice && (
                            <span className="px-2 py-0.5 bg-purple-700 text-white font-medium text-[9.5px] rounded-[3px]">
                                ออกใบกำกับภาษีแยก
                            </span>
                        )}
                    </div>
                    {trackingNumber && (
                        <div className="mt-1.5 flex items-center justify-end text-[9.5px] font-normal text-slate-800">
                            <span className="text-slate-700 mr-1">เลขพัสดุ:</span>
                            <span className="font-mono bg-white px-1.5 py-0.5 rounded-[3px] border border-slate-300 font-medium text-slate-900">{trackingNumber}</span>
                        </div>
                    )}
                </div>
            </div>
        </>
    );
}