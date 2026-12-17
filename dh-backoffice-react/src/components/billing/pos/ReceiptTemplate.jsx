import { useState } from 'react';
import { X, Printer, ToggleLeft, ToggleRight } from 'lucide-react';
import { userService } from '../../../firebase/userService';
import { auth } from '../../../firebase/config';
import { useAuth } from '../../../contexts/AuthContext';

import ReceiptHeader from './receipt/ReceiptHeader';
import ReceiptItems from './receipt/ReceiptItems';
import ReceiptFooter from './receipt/ReceiptFooter';
import PrintReceiptModePopup from './receipt/PrintReceiptModePopup';
import { getCustomerDisplayName } from 'dh-shared/src/utils/customerUtils';
import { getRenderableImageUrl } from 'dh-shared';
import { calculateCanonicalTotals } from 'dh-shared/src/priceEngine';
import { calculateDetailedVat } from 'dh-shared/src/taxEngine';
import { getBankLabel, getBankLogoPath } from '../../../constants/bankConstants';

function ReceiptToolbar({ onClose, format, toggleFormat, isSavingPref, handlePrint }) {
    return (
        <div className="w-full max-w-[155mm] flex justify-between items-center bg-white p-3 rounded-t-xl border-b shadow-xs">
            <div className="flex items-center gap-3">
                <button 
                    onClick={onClose} 
                    className="p-1.5 hover:bg-gray-100 text-gray-500 rounded-lg transition-colors cursor-pointer"
                    title="ปิดหน้าต่าง"
                >
                    <X size={20}/>
                </button>
                <span className="font-bold text-gray-700">
                    บิลขนาด A5 ({format === 'full' ? 'ฉบับเต็ม' : 'กระชับ'})
                </span>
            </div>
            
            <div className="flex items-center gap-3">
                <button 
                    onClick={toggleFormat} 
                    disabled={isSavingPref} 
                    className="flex items-center gap-1.5 border px-2.5 py-1 rounded-lg bg-gray-50 text-[11px] font-black hover:bg-gray-100 transition-colors disabled:opacity-50 cursor-pointer focus:outline-hidden"
                    title="สลับรูปแบบบิล (ฉบับย่อ / ฉบับเต็ม)"
                >
                    <span className={format === 'short' ? 'text-orange-600 font-bold' : 'text-gray-400'}>ฉบับย่อ</span>
                    {format === 'short' ? <ToggleLeft className="text-gray-400" size={24}/> : <ToggleRight className="text-orange-500" size={24}/>}
                    <span className={format === 'full' ? 'text-orange-600 font-bold' : 'text-gray-400'}>ฉบับเต็ม</span>
                </button>

                <button 
                    onClick={handlePrint} 
                    className="bg-orange-500 hover:bg-orange-600 text-white px-4 py-1.5 rounded-lg font-bold text-sm flex items-center gap-2 transition-colors cursor-pointer"
                >
                    <Printer size={16}/> พิมพ์บิล
                </button>
            </div>
        </div>
    );
}

function processReceiptData(props) {
    const {
        activeTab,
        convertToThaiBahtText,
        itemSubTotal = 0,
        manualDiscount = 0,
        promoDiscount = 0,
        otherFeeAmount = 0,
        shippingFee = 0,
        vatAmount = 0,
        vatType = 'exempt',
        walletUsed = 0,
        remainingToPay = 0,
        orderData = null,
        eligibleFreebies = [],
        currentUserProfile = null
    } = props;

    const data = orderData || activeTab || {};
    const { customer, items = [], fulfillmentType, billNote, orderId } = data;
    const appliedPromoDetails = data.appliedPromoDetails || data.appliedPromotion || null;

    // Use calculateCanonicalTotals if orderData is provided
    const canonical = orderData ? calculateCanonicalTotals(orderData) : null;
    const _itemSubTotal = canonical ? canonical.itemsSubTotal : itemSubTotal;
    const _manualDiscount = canonical ? canonical.manualDiscount : manualDiscount;
    const _manualDiscountType = String(data.overallDiscountType || '').trim().toUpperCase();
    const _manualDiscountValue = Number(
        data.overallDiscountValue ?? (!orderData ? data.overallDiscount : 0) ?? 0
    );
    const _promoDiscount = canonical ? canonical.promoDiscount : promoDiscount;
    const _otherFeeAmount = canonical ? canonical.otherFees : otherFeeAmount;
    const _otherFeeName = data.otherFeeName || orderData?.otherFeeName || activeTab?.otherFeeName || '';
    const _otherFeeItems = Array.isArray(data.otherFeeItems)
        ? data.otherFeeItems
        : Array.isArray(orderData?.otherFeeItems)
            ? orderData.otherFeeItems
            : Array.isArray(activeTab?.otherFeeItems)
                ? activeTab.otherFeeItems
                : null;
    const _shippingFee = canonical ? canonical.shippingFee : shippingFee;

    const _vatType = data.vatType || vatType || 'exempt';
    const _vatOnShipping = !!data.vatOnShipping;
    const _vatRate = Number(data.vatRate || 7);
    // 🛡️ Post-Tax/Shipping Adjustment: do not include _otherFeeAmount in _baseTotal for VAT calculation
    const _baseTotal = Math.max(0, _itemSubTotal - _manualDiscount - _promoDiscount);

    const _isExempt = _vatType === 'exempt' || _vatType === 'none' || _vatType === 'ไม่มี VAT';
    const _taxableSubTotal = (items || []).reduce((sum, item) => {
        if (item.isFreebie) return sum;
        const p = Math.max(0, Number(item.price ?? item.priceAtPurchase ?? 0));
        const d = Math.max(0, Number(item.discount || 0));
        const q = Math.max(0, Number(item.qty ?? item.quantity ?? 1));
        const hasTax = (item.taxRate !== undefined && item.taxRate !== null) ? Number(item.taxRate) > 0 : !_isExempt;
        return hasTax ? sum + Math.max(0, p - d) * q : sum;
    }, 0);
    const _taxableProductNet = _itemSubTotal > 0
        ? Math.round((_baseTotal * (_taxableSubTotal / _itemSubTotal)) * 100) / 100
        : 0;

    const vatBreakdown = canonical 
        ? canonical.vatBreakdown 
        : calculateDetailedVat({
            productNet: _baseTotal,
            taxableProductNet: _taxableProductNet,
            shippingFee: _shippingFee,
            vatType: _vatType,
            vatOnShipping: _vatOnShipping,
            vatRate: _vatRate
        });

    const _vatAmount = vatBreakdown.vatAmount;
    // Canonical calculation or fallback draft preview: other fees applied at the very end
    const _netTotal = canonical ? canonical.netTotal : Math.max(0, Math.round((vatBreakdown.netTotal + _otherFeeAmount) * 100) / 100);

    // Freebies handling
    let finalItems = items ? [...items] : [];
    if (!orderData && eligibleFreebies?.length > 0) {
        const previewFreebies = eligibleFreebies.map(f => {
            const conditionText = [];
            if (f.minSpend > 0) conditionText.push(`ยอด${f.minSpend}฿`);
            if (f.minQty > 0) conditionText.push(`ครบ${f.minQty}ชิ้น`);
            if (f.applicableSkus?.length > 0) conditionText.push('เฉพาะรุ่น');
            return {
                sku: f.itemName,
                name: `[แถมฟรี] ${f.productName || f.itemName}`,
                qty: Number(f.calculatedQty) || Math.min(Number(f.qty) || 1, Number(f.maxPerBill) || Number(f.qty) || 1),
                price: 0,
                discount: 0,
                total: 0,
                isFreebie: true,
                note: f.title,
                conditions: conditionText,
                noteColor: 'rose'
            };
        });
        finalItems = [...finalItems, ...previewFreebies];
    } else if (orderData && orderData.appliedFreebies?.length > 0) {
        orderData.appliedFreebies.forEach(f => {
            if (!finalItems.some(i => (i.sku === f.itemName || i.id === f.itemName) && i.isFreebie)) {
                finalItems.push({
                    sku: f.itemName,
                    name: `[แถมฟรี] ${f.productName || f.title || f.itemName}`,
                    qty: f.calculatedQty || f.qty || 1,
                    price: 0,
                    discount: 0,
                    total: 0,
                    isFreebie: true,
                    note: f.title,
                    noteColor: 'rose'
                });
            }
        });
    }

    // Staff name resolution
    const rawStaffName =
        data?.staffNickname ||
        data?.staffName ||
        data?.createdByName ||
        data?.sellerName ||
        data?.actorName ||
        data?.creatorName;
    const isInvalidStaff =
        !rawStaffName ||
        ['POS', 'SYSTEM', 'FRONTEND', 'WEB'].includes(String(rawStaffName).trim().toUpperCase());
    let staffName = isInvalidStaff ? null : String(rawStaffName).trim();
    const profileStaffName =
        currentUserProfile?.nickname ||
        currentUserProfile?.firstName ||
        currentUserProfile?.displayName ||
        '';
    staffName ||=
        String(profileStaffName).trim() ||
        auth?.currentUser?.displayName ||
        auth?.currentUser?.email?.split('@')[0] ||
        'พนักงาน POS';

    // Page chunks (8 items per page)
    const pageChunks = [];
    if (finalItems.length <= 8) {
        pageChunks.push(finalItems);
    } else {
        for (let i = 0; i < finalItems.length; i += 8) {
            pageChunks.push(finalItems.slice(i, i + 8));
        }
    }

    // Total counts excluding freebies
    const nonFreebies = (items || []).filter(item => !item.isFreebie);
    const totalItemsCount = nonFreebies.length;
    const totalQtyCount = nonFreebies.reduce((sum, item) => sum + Number(item.qty ?? item.quantity ?? item.count ?? 1), 0);

    const _walletUsed = Number(
        orderData
            ? (orderData.walletUsed ?? orderData.walletUsedAmount ?? orderData.summary?.walletUsed ?? orderData.calculationLog?.usedWallet ?? orderData.creditUsed ?? 0)
            : (walletUsed || 0)
    );
    const _payableTotal = Math.max(0, Math.round((_netTotal - _walletUsed) * 100) / 100);

    // Bank account / payment status label (Transfer/QR/Cash/Unpaid/Credit)
    const paymentMethod = data.paymentMethod || data.paymentType || 'Transfer';
    const paymentMethodLower = String(paymentMethod).trim().toLowerCase();
    const isTransferPayment = ['transfer', 'โอนเงิน', 'qr', 'promptpay'].includes(paymentMethodLower);
    const rawBankVal = String(data.bankAccount || data.paymentDetails?.bankAccount || '').trim();
    const rawBankUpper = rawBankVal.toUpperCase();
    const isCashPayment = ['cash', 'เงินสด'].includes(paymentMethodLower) || rawBankUpper === 'CASH';
    const customBankAccount = String(data.customBankAccount || data.paymentDetails?.customBankAccount || '').trim();
    const paymentStatusLower = String(data.paymentStatus || '').trim().toLowerCase();
    const orderStatusLower = String(data.orderStatus || data.status || '').trim().toLowerCase();

    let bankAccountLabel = 'รับโอนเข้าบัญชี';
    let bankAccountDisplay = '';
    let paymentLogoUrl = '';
    let paymentTone = 'transfer';

    if (
        rawBankUpper === 'CREDIT_UNPAID' ||
        paymentStatusLower === 'on_account' ||
        orderStatusLower === 'on_account' ||
        Boolean(data.isCreditBill)
    ) {
        bankAccountLabel = 'สถานะการชำระเงิน';
        bankAccountDisplay = 'ค้างชำระ (ลูกค้าเครดิต)';
        paymentLogoUrl = getBankLogoPath('CREDIT_UNPAID');
        paymentTone = 'credit';
    } else if (
        rawBankUpper === 'UNPAID' ||
        (isTransferPayment && !rawBankVal && ['draft', 'pending', 'unpaid'].includes(orderStatusLower || paymentStatusLower))
    ) {
        bankAccountLabel = 'สถานะการชำระเงิน';
        bankAccountDisplay = 'ยังไม่ชำระเงิน (รอโอน)';
        paymentLogoUrl = getBankLogoPath('UNPAID');
        paymentTone = 'unpaid';
    } else if (isTransferPayment && rawBankVal) {
        bankAccountLabel = 'รับโอนเข้าบัญชี';
        paymentLogoUrl = getBankLogoPath(rawBankUpper);
        paymentTone = 'transfer';
        if (rawBankUpper === 'CUSTOM' && customBankAccount) {
            bankAccountDisplay = customBankAccount;
        } else {
            bankAccountDisplay = getBankLabel(rawBankVal);
            if (bankAccountDisplay.startsWith('เข้าบัญชี: ')) {
                bankAccountDisplay = bankAccountDisplay.replace('เข้าบัญชี: ', '').replace(' (default)', '');
            }
        }
    } else if (isCashPayment) {
        bankAccountLabel = 'ช่องทางการชำระเงิน';
        bankAccountDisplay = 'ชำระเงินสด';
        paymentLogoUrl = getBankLogoPath('CASH');
        paymentTone = 'cash';
    }

    const slipsArray = Array.isArray(data.slips) ? data.slips.filter((s) => s && s.url) : [];
    const rawSlipUrl =
        data.slipUrl ||
        data.slipImage ||
        data.paymentSlipUrl ||
        data.paymentDetails?.slipUrl ||
        slipsArray[0]?.url ||
        '';
    const copySlipUrl = rawSlipUrl ? getRenderableImageUrl(rawSlipUrl) : '';
    const totalSlipsCount = slipsArray.length > 0 ? slipsArray.length : (rawSlipUrl ? 1 : 0);

    return {
        data,
        customer,
        fulfillmentType,
        billNote,
        orderId,
        appliedPromoDetails,
        _itemSubTotal,
        _manualDiscount,
        _manualDiscountType,
        _manualDiscountValue,
        _promoDiscount,
        _otherFeeAmount,
        _otherFeeName,
        _otherFeeItems,
        _shippingFee,
        _walletUsed,
        _payableTotal,
        _vatAmount: vatBreakdown.vatAmount,
        vatBreakdown,
        _netTotal,
        staffName,
        pageChunks,
        totalItemsCount,
        totalQtyCount,
        _vatOnShipping,
        bankAccountDisplay,
        bankAccountLabel,
        paymentLogoUrl,
        paymentTone,
        copySlipUrl,
        totalSlipsCount
    };
}

export function printA5Element(printContent, orderId = 'Draft', printMode = 'both') {
    if (!printContent) return;

    const normalizedMode = printMode === 'color' || printMode === 'copy' ? printMode : 'both';
    const eagerContentHtml = printContent.outerHTML.replace(/loading=["']lazy["']/gi, 'loading="eager"');
    const pagesHtml = [
        normalizedMode !== 'copy' ? `<div class="print-page">${eagerContentHtml}</div>` : '',
        normalizedMode !== 'color' ? `<div class="print-page copy-page">${eagerContentHtml}</div>` : ''
    ].filter(Boolean).join('\n');

    const oldIframe = document.getElementById('dh-print-iframe-a5');
    if (oldIframe) oldIframe.remove();

    const iframe = document.createElement('iframe');
    iframe.id = 'dh-print-iframe-a5';
    iframe.style.position = 'fixed';
    iframe.style.left = '0';
    iframe.style.top = '0';
    iframe.style.width = '148mm';
    iframe.style.height = '210mm';
    iframe.style.border = '0';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';
    iframe.style.zIndex = '-1';
    document.body.appendChild(iframe);

    const styles = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'))
        .map(style => style.outerHTML)
        .join('\n');

    const iframeDoc = iframe.contentWindow.document;
    iframeDoc.open();
    iframeDoc.write(`
        <!DOCTYPE html>
        <html lang="th">
        <head>
            <meta charset="utf-8">
            <base href="${window.location.origin}/">
            <title>A5 Receipt - ${orderId || 'Draft'}</title>
            ${styles}
            <style>
                @page { size: A5 portrait; margin: 0; }
                * { box-sizing: border-box; }
                html, body { 
                    width: 100%;
                    font-family: "IBM Plex Sans Thai", "Sarabun", -apple-system, BlinkMacSystemFont, sans-serif;
                    font-variant-numeric: tabular-nums;
                    background: white !important; 
                    margin: 0 !important; 
                    padding: 0 !important; 
                    -webkit-print-color-adjust: exact !important; 
                    print-color-adjust: exact !important; 
                }
                table { width: 100%; border-collapse: collapse; }
                th, td { text-align: left; }
                th.text-right, td.text-right { text-align: right !important; }
                th.text-center, td.text-center { text-align: center !important; }
                .print-page { 
                    position: relative; 
                    margin: 0 !important; 
                    padding: 0 !important; 
                    page-break-after: auto; 
                    break-after: auto;
                }
                /* Copy page: monochrome document + vibrant yellow Qty highlight for packing staff */
                .copy-page .receipt-page-container img,
                .copy-page .receipt-page-container svg {
                    filter: grayscale(100%) !important;
                }
                .receipt-copy-slip,
                .receipt-footer-copy {
                    display: none !important;
                }
                .copy-page .receipt-footer-original {
                    display: none !important;
                }
                .copy-page .receipt-footer-copy {
                    display: flex !important;
                }
                .copy-page .receipt-copy-slip {
                    display: flex !important;
                    flex-direction: column !important;
                    align-items: center !important;
                }
                .copy-page .receipt-copy-slip img {
                    filter: grayscale(100%) contrast(1.08) !important;
                }
                .copy-page .receipt-signatures-row.has-copy-slip {
                    align-items: flex-start !important;
                    padding-top: 10px !important;
                    padding-left: 8px !important;
                    padding-right: 8px !important;
                }
                .copy-page .receipt-signatures-row.has-copy-slip > .receipt-sig-col {
                    padding-top: 18px !important;
                }
                .copy-page .receipt-page-container *:not(.receipt-qty-multi):not(.receipt-overlay-note-text) {
                    color: #0f172a !important;
                    border-color: #cbd5e1 !important;
                }
                .receipt-overlay-ui-only {
                    display: none !important;
                }
                .receipt-overlay-note-box {
                    border-color: transparent !important;
                    background: transparent !important;
                    box-shadow: none !important;
                }
                .copy-page .receipt-page-container .text-slate-300 {
                    color: #cbd5e1 !important;
                }
                .copy-page .receipt-page-container .text-slate-600 {
                    color: #475569 !important;
                }
                .copy-page .receipt-page-container .text-slate-700,
                .copy-page .receipt-page-container .text-slate-800 {
                    color: #1e293b !important;
                }
                .copy-page .receipt-page-container .bg-slate-900 {
                    background-color: #0f172a !important;
                    color: #ffffff !important;
                }
                .copy-page .receipt-page-container .bg-purple-700 {
                    background-color: #334155 !important;
                    color: #ffffff !important;
                }
                .copy-page .receipt-page-container .bg-emerald-50 {
                    background-color: #f1f5f9 !important;
                }
                .copy-page .receipt-page-container .border-slate-900,
                .copy-page .receipt-page-container .border-b-slate-900,
                .copy-page .receipt-page-container .border-t-slate-900 {
                    border-color: #0f172a !important;
                }
                .copy-page .receipt-page-container .border-slate-600 {
                    border-color: #475569 !important;
                }
                .copy-page .receipt-page-container .border-blue-600,
                .copy-page .receipt-page-container .border-amber-500 {
                    border-left-color: #475569 !important;
                }
                .copy-page .receipt-page-container .receipt-payment-callout {
                    background-color: #f1f5f9 !important;
                    border: none !important;
                    border-left: 3px solid #0f172a !important;
                }
                .copy-page .receipt-qty-badge.receipt-qty-multi {
                    background-color: #fde047 !important;
                    color: #0f172a !important;
                    border: 1.5px solid #a16207 !important;
                    font-size: 13.5px !important;
                    font-weight: 800 !important;
                    padding: 2.5px 6px !important;
                }
                #printable-receipt, .printable-receipt-sheets { 
                    width: 100% !important; 
                    gap: 0 !important;
                    padding: 0 !important; 
                    margin: 0 !important; 
                    box-shadow: none !important; 
                    border: none !important; 
                    display: block !important; 
                }
                .receipt-page-container { 
                    width: 100% !important;
                    max-width: 148mm !important;
                    height: auto !important;
                    min-height: 0 !important;
                    padding: 8mm 7mm 6mm 7mm !important;
                    margin: 0 auto !important; 
                    box-shadow: none !important;
                    display: flex !important; 
                    flex-direction: column !important;
                    position: relative !important; 
                    page-break-after: always !important; 
                    break-after: page !important;
                    page-break-inside: avoid !important;
                    break-inside: avoid !important;
                }
                .print-page:last-child .receipt-page-container:last-child {
                    page-break-after: auto !important;
                    break-after: auto !important;
                }
                .copy-page .receipt-page-container::before {
                    content: 'สำเนา';
                    position: absolute; 
                    top: 40%; 
                    left: 50%; 
                    transform: translate(-50%, -50%) rotate(-45deg);
                    font-size: 96px; 
                    color: rgba(15, 23, 42, 0.13); 
                    font-weight: 900; 
                    letter-spacing: 0.08em;
                    z-index: 9999; 
                    pointer-events: none; 
                    white-space: nowrap;
                }
                tr { page-break-inside: avoid; }
            </style>
        </head>
        <body>
            ${pagesHtml}
            <script>
                window.onload = function() {
                    var printed = false;
                    var triggerPrint = function() {
                        if (printed) return;
                        printed = true;
                        var MAX_SAFE_H = 740;
                        document.querySelectorAll('.receipt-page-container').forEach(function(el) {
                            var h = el.scrollHeight;
                            if (h > MAX_SAFE_H) {
                                el.style.zoom = (MAX_SAFE_H / h).toFixed(4);
                            }
                        });
                        window.focus();
                        window.print();
                    };

                    var imgs = Array.prototype.slice.call(document.querySelectorAll('img'));
                    var imgPromises = imgs.map(function(img) {
                        img.loading = 'eager';
                        var waitLoad = img.complete
                            ? Promise.resolve()
                            : new Promise(function(resolve) {
                                img.addEventListener('load', resolve, { once: true });
                                img.addEventListener('error', resolve, { once: true });
                            });
                        return waitLoad.then(function() {
                            return typeof img.decode === 'function'
                                ? img.decode().catch(function() {})
                                : Promise.resolve();
                        });
                    });

                    var fontsReady = (document.fonts && document.fonts.ready)
                        ? document.fonts.ready.catch(function() {})
                        : Promise.resolve();

                    var fallbackTimer = setTimeout(triggerPrint, 2500);
                    Promise.all(imgPromises.concat([fontsReady])).then(function() {
                        clearTimeout(fallbackTimer);
                        setTimeout(triggerPrint, 120);
                    });
                };
            </script>
        </body>
        </html>
    `);
    iframeDoc.close();
}

export function ReceiptA5Sheets({
    format = 'short',
    convertToThaiBahtText,
    containerId = 'printable-receipt',
    onItemNameClick = null,
    renderItemsOverlay = null,
    ...restProps
}) {
    const { profile } = useAuth();
    const {
        data,
        customer,
        fulfillmentType,
        billNote,
        orderId,
        appliedPromoDetails,
        _itemSubTotal,
        _manualDiscount,
        _manualDiscountType,
        _manualDiscountValue,
        _promoDiscount,
        _otherFeeAmount,
        _otherFeeName,
        _otherFeeItems,
        _shippingFee,
        _walletUsed,
        _payableTotal,
        vatBreakdown,
        _netTotal,
        staffName,
        pageChunks,
        totalItemsCount,
        totalQtyCount,
        _vatOnShipping,
        bankAccountDisplay,
        bankAccountLabel,
        paymentLogoUrl,
        paymentTone,
        copySlipUrl,
        totalSlipsCount
    } = processReceiptData({ ...restProps, convertToThaiBahtText, currentUserProfile: profile });

    const rawPhone = customer?.phone || data.customerInfo?.phone || data.walkInPhone;
    const isPickup = fulfillmentType === 'StorePickup' || fulfillmentType === 'ZeerBranch';
    const displayPhone = ((isPickup || !data.hidePhone) && rawPhone) ? rawPhone : '-';

    const displayName = getCustomerDisplayName(customer) === 'ลูกค้าทั่วไป'
        ? (getCustomerDisplayName(data.customerInfo) === 'ลูกค้าทั่วไป'
            ? getCustomerDisplayName(data, 'ลูกค้าทั่วไป')
            : getCustomerDisplayName(data.customerInfo))
        : getCustomerDisplayName(customer);

    return (
        <div
            id={containerId}
            className="printable-receipt-sheets flex flex-col gap-6 items-center w-full"
            style={{ fontFamily: "'IBM Plex Sans Thai', sans-serif", fontVariantNumeric: 'tabular-nums' }}
        >
            {pageChunks.map((chunk, pageIdx) => {
                const paddedChunk = [...chunk];
                while (paddedChunk.length < 5) {
                    paddedChunk.push({ isEmptyRow: true });
                }

                const isLastPage = pageIdx === pageChunks.length - 1;

                return (
                    <div
                        key={pageIdx}
                        className="bg-white px-6 py-[22px] shadow-lg text-slate-900 relative leading-[1.45] flex flex-col receipt-page-container shrink-0"
                        style={{
                            width: '148mm',
                            minHeight: '210mm',
                            fontSize: '11.5px',
                            boxSizing: 'border-box',
                            fontFamily: "'IBM Plex Sans Thai', 'Sarabun', sans-serif",
                            fontVariantNumeric: 'tabular-nums'
                        }}
                    >
                        <ReceiptHeader
                            orderId={orderId || 'Draft'}
                            displayName={displayName}
                            displayPhone={displayPhone}
                            customer={customer}
                            format={format}
                            orderData={restProps.orderData}
                            fulfillmentType={fulfillmentType}
                            data={data}
                            pageIndex={pageIdx + 1}
                            totalPages={pageChunks.length}
                        />

                        <div className="relative">
                            <ReceiptItems
                                items={paddedChunk}
                                startIndex={pageIdx * 8}
                                format={format}
                                vatType={vatBreakdown?.vatType}
                                vatRate={vatBreakdown?.vatRate}
                                onItemNameClick={onItemNameClick}
                            />
                            {typeof renderItemsOverlay === 'function'
                                ? renderItemsOverlay({ pageIndex: pageIdx })
                                : null}
                        </div>

                        <ReceiptFooter
                            _thaiBahtText={convertToThaiBahtText ? convertToThaiBahtText(_payableTotal) : ''}
                            billNote={isLastPage ? billNote : (pageChunks.length > 1 ? 'อ่านต่อแผ่นถัดไป...' : billNote)}
                            _itemSubTotal={_itemSubTotal}
                            _promoDiscount={_promoDiscount}
                            _manualDiscount={_manualDiscount}
                            _manualDiscountType={_manualDiscountType}
                            _manualDiscountValue={_manualDiscountValue}
                            _otherFeeAmount={_otherFeeAmount}
                            _otherFeeName={_otherFeeName}
                            _otherFeeItems={_otherFeeItems}
                            _shippingFee={_shippingFee}
                            _walletUsed={_walletUsed}
                            _netTotal={_netTotal}
                            _payableTotal={_payableTotal}
                            vatBreakdown={vatBreakdown}
                            staffName={staffName}
                            appliedPromoDetails={appliedPromoDetails}
                            totalItemsCount={totalItemsCount}
                            totalQtyCount={totalQtyCount}
                            _vatOnShipping={_vatOnShipping}
                            bankAccountDisplay={bankAccountDisplay}
                            bankAccountLabel={bankAccountLabel}
                            paymentLogoUrl={paymentLogoUrl}
                            paymentTone={paymentTone}
                            copySlipUrl={isLastPage ? copySlipUrl : ''}
                            totalSlipsCount={isLastPage ? totalSlipsCount : 0}
                            terms={data?.terms || ''}
                        />
                    </div>
                );
            })}
        </div>
    );
}

export default function ReceiptTemplate(props) {
    const { profile } = useAuth();
    const {
        activeTab,
        updateActiveTab,
        onClose,
        convertToThaiBahtText,
        orderData = null
    } = props;

    const {
        data,
        customer,
        fulfillmentType,
        billNote,
        orderId,
        appliedPromoDetails,
        _itemSubTotal,
        _manualDiscount,
        _manualDiscountType,
        _manualDiscountValue,
        _promoDiscount,
        _otherFeeAmount,
        _otherFeeName,
        _otherFeeItems,
        _shippingFee,
        _walletUsed,
        _payableTotal,
        vatBreakdown,
        _netTotal,
        staffName,
        pageChunks,
        totalItemsCount,
        totalQtyCount,
        _vatOnShipping,
        bankAccountDisplay,
        bankAccountLabel,
        paymentLogoUrl,
        paymentTone,
        copySlipUrl,
        totalSlipsCount
    } = processReceiptData({ ...props, currentUserProfile: profile });

    const [format, setFormat] = useState(data.receiptFormat || 'short');
    const [isSavingPref, setIsSavingPref] = useState(false);
    const [isPrintPopupOpen, setIsPrintPopupOpen] = useState(false);

    const toggleFormat = async () => {
        const newFormat = format === 'short' ? 'full' : 'short';
        setFormat(newFormat);
        if (updateActiveTab) updateActiveTab({ receiptFormat: newFormat });
        const targetId = customer?.id || customer?.uid;
        if (targetId && typeof targetId === 'string' && !targetId.startsWith('WALKIN')) {
            setIsSavingPref(true);
            try {
                await userService.updateUserPreferences(targetId, { receiptFormat: newFormat });
            } catch (err) {
                console.error('Receipt preference save error:', err);
            } finally {
                setIsSavingPref(false);
            }
        }
    };

    const handlePrintWithMode = (mode) => {
        setIsPrintPopupOpen(false);
        const printContent = document.getElementById('printable-receipt');
        if (!printContent) return;
        printA5Element(printContent, orderId || 'Draft', mode);
    };

    const handlePrint = () => {
        setIsPrintPopupOpen(true);
    };

    const rawPhone = customer?.phone || data.customerInfo?.phone || data.walkInPhone;
    const isPickup = fulfillmentType === 'StorePickup' || fulfillmentType === 'ZeerBranch';
    const displayPhone = ((isPickup || !data.hidePhone) && rawPhone) ? rawPhone : '-';

    const displayName = getCustomerDisplayName(customer) === 'ลูกค้าทั่วไป'
        ? (getCustomerDisplayName(data.customerInfo) === 'ลูกค้าทั่วไป'
            ? getCustomerDisplayName(data, 'ลูกค้าทั่วไป')
            : getCustomerDisplayName(data.customerInfo))
        : getCustomerDisplayName(customer);

    return (
        <div 
            onClick={onClose} 
            className="fixed inset-0 z-9999 bg-black/60 flex flex-col items-center justify-center p-4 backdrop-blur-xs cursor-pointer"
        >
            {/* Toolbar */}
            <div onClick={(e) => e.stopPropagation()} className="w-full max-w-[155mm] cursor-default">
                <ReceiptToolbar 
                    onClose={onClose} 
                    format={format} 
                    toggleFormat={toggleFormat} 
                    isSavingPref={isSavingPref} 
                    handlePrint={handlePrint} 
                />
            </div>

            {/* A5 Viewer */}
            <div 
                onClick={(e) => e.stopPropagation()} 
                className="w-full max-w-[155mm] flex-1 overflow-y-auto bg-gray-200/50 p-4 flex justify-center cursor-default"
            >
                {/* 📝 A5 Paper Container Wrapper */}
                <div id="printable-receipt" className="flex flex-col gap-6 items-center w-full">
                    {pageChunks.map((chunk, pageIdx) => {
                        const paddedChunk = [...chunk];
                        while (paddedChunk.length < 5) {
                            paddedChunk.push({ isEmptyRow: true });
                        }

                        const chunkSubTotal = chunk.reduce((sum, item) => {
                            if (item.isFreebie) return sum;
                            const price = Number(item.price ?? item.priceAtPurchase ?? item.pricePerUnit ?? item.unitPrice ?? 0);
                            const qty = Number(item.qty ?? item.quantity ?? item.count ?? 1);
                            return sum + (price * qty);
                        }, 0);

                        const isLastPage = pageIdx === pageChunks.length - 1;

                        return (
                            <div 
                                key={pageIdx} 
                                className="bg-white px-6 py-[22px] shadow-lg text-slate-900 relative leading-[1.45] flex flex-col receipt-page-container shrink-0" 
                                style={{
                                    width: '148mm',
                                    minHeight: '210mm',
                                    fontSize: '11.5px',
                                    boxSizing: 'border-box',
                                    fontFamily: "'IBM Plex Sans Thai', 'Sarabun', sans-serif",
                                    fontVariantNumeric: 'tabular-nums'
                                }}
                            >
                                <ReceiptHeader 
                                    orderId={orderId || 'Draft'}
                                    displayName={displayName}
                                    displayPhone={displayPhone}
                                    customer={customer}
                                    format={format}
                                    orderData={orderData}
                                    fulfillmentType={fulfillmentType}
                                    data={data}
                                    pageIndex={pageIdx + 1}
                                    totalPages={pageChunks.length}
                                />

                                <ReceiptItems 
                                    items={paddedChunk} 
                                    startIndex={pageIdx * 8} 
                                    format={format}
                                    vatType={vatBreakdown?.vatType}
                                    vatRate={vatBreakdown?.vatRate}
                                />

                                <ReceiptFooter 
                                    _thaiBahtText={convertToThaiBahtText ? convertToThaiBahtText(_payableTotal) : ''}
                                    billNote={isLastPage ? billNote : (pageChunks.length > 1 ? 'อ่านต่อแผ่นถัดไป...' : billNote)}
                                    _itemSubTotal={_itemSubTotal}
                                    _promoDiscount={_promoDiscount}
                                    _manualDiscount={_manualDiscount}
                                    _manualDiscountType={_manualDiscountType}
                                    _manualDiscountValue={_manualDiscountValue}
                                    _otherFeeAmount={_otherFeeAmount}
                                    _otherFeeName={_otherFeeName}
                                    _otherFeeItems={_otherFeeItems}
                                    _shippingFee={_shippingFee}
                                    _walletUsed={_walletUsed}
                                    _netTotal={_netTotal}
                                    _payableTotal={_payableTotal}
                                    vatBreakdown={vatBreakdown}
                                    staffName={staffName}
                                    appliedPromoDetails={appliedPromoDetails}
                                    totalItemsCount={totalItemsCount}
                                    totalQtyCount={totalQtyCount}
                                    _vatOnShipping={_vatOnShipping}
                                    bankAccountDisplay={bankAccountDisplay}
                                    bankAccountLabel={bankAccountLabel}
                                    paymentLogoUrl={paymentLogoUrl}
                                    paymentTone={paymentTone}
                                    copySlipUrl={isLastPage ? copySlipUrl : ''}
                                    totalSlipsCount={isLastPage ? totalSlipsCount : 0}
                                    terms={activeTab?.terms || ''}
                                />
                            </div>
                        );
                    })}
                </div>
            </div>

            <PrintReceiptModePopup
                isOpen={isPrintPopupOpen}
                orderId={orderId || 'Draft'}
                onSelectMode={handlePrintWithMode}
                onClose={() => setIsPrintPopupOpen(false)}
            />
        </div>
    );
}