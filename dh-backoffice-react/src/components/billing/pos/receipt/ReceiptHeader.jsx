import { Calendar, Truck, Store, Phone } from 'lucide-react';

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
    const rawVatType = String(data?.vatType || orderData?.vatType || '').trim().toLowerCase();
    const isExplicitExempt = rawVatType === 'exempt' || rawVatType === 'none' || rawVatType === 'ไม่มี vat';
    const isTaxInvoice =
        rawVatType === 'included' ||
        rawVatType === 'excluded' ||
        rawVatType === 'รวม vat' ||
        rawVatType === 'แยก vat' ||
        (!isExplicitExempt && Boolean(data?.isTaxInvoice || orderData?.isTaxInvoice || customer?.taxInvoiceNeeded));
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
                    <h2 className="font-semibold text-[10.5px] bg-slate-900 text-white px-2.5 py-0.5 rounded-[3px] leading-snug inline-block">
                        {isTaxInvoice ? 'ใบเสร็จรับเงิน / ใบกำกับภาษี' : 'ใบเสร็จรับเงิน'}
                    </h2>
                    <p className="font-bold text-[18px] leading-none tracking-tight tabular-nums text-slate-900 mt-1">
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
            <div className="grid grid-cols-[1.15fr_0.85fr] gap-3.5 mb-3 bg-slate-50 px-3 py-2 rounded-[4px] border border-slate-200">
                <div className="min-w-0">
                    <p className="text-[9.5px] font-medium text-slate-700 uppercase mb-0.5">ผู้รับสินค้า (Customer)</p>
                    <p className="font-semibold text-[12.5px] text-slate-900 leading-snug truncate">{displayName}</p>
                    {contactPerson && contactPerson !== displayName && (
                        <p className="text-[10.5px] text-slate-800 font-normal truncate mt-0.5">ผู้ติดต่อ: {contactPerson}</p>
                    )}
                    <p className="font-medium text-[11px] text-blue-700 flex items-center gap-1 mt-0.5"><Phone size={10}/> {displayPhone}</p>
                    {customerTaxId && (
                        <p className="text-[10px] text-slate-800 font-medium mt-0.5">
                            TAX ID: <span className="font-mono">{customerTaxId}</span> {customerBranch ? `(${customerBranch})` : ''}
                        </p>
                    )}
                    {format === 'full' && (() => {
                        const addr = customer?.address || customer?.fullAddress || data?.customerAddress || data?.shippingAddress || data?.address || orderData?.customerAddress || orderData?.shippingAddress || orderData?.address;
                        if (!addr) return null;
                        let text = '';
                        if (typeof addr === 'string') {
                            text = addr;
                        } else if (typeof addr === 'object') {
                            text = addr.fullAddress || [
                                addr.addressLine || addr.address,
                                addr.subDistrict ? `ต.${addr.subDistrict}` : '',
                                addr.district ? `อ.${addr.district}` : '',
                                addr.province ? `จ.${addr.province}` : '',
                                addr.postalCode || addr.zipCode
                            ].filter(Boolean).join(' ');
                        }
                        return text ? <p className="text-[10px] text-slate-800 font-normal leading-snug mt-1 line-clamp-2">{text}</p> : null;
                    })()}
                </div>
                <div className="text-right border-l pl-3 border-slate-200">
                    <p className="text-[10px] font-normal text-slate-700 mb-0.5 flex items-baseline justify-end gap-1">
                        <span>เลขที่ใบเสร็จ:</span>
                        <span className="font-semibold text-[11.5px] text-slate-900">{orderId || 'DRAFT'}</span>
                    </p>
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
                            <span className="px-2 py-0.5 bg-purple-700 text-white font-medium text-[9.5px] rounded-[3px] uppercase">
                                TAX ใบกำกับภาษี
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
