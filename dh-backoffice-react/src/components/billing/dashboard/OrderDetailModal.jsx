import { useState, useEffect } from 'react';
import { Receipt, Copy, Clock, MapPin, Phone, User, CalendarDays, Loader2, CheckCircle, Package, Globe } from 'lucide-react';
import OrderSummary from './OrderSummary';
import OrderActions from './OrderActions';
import OrderHistoryTab from './OrderHistoryTab';
import { billingStatusTransaction } from '../../../firebase/billingStatusTransaction';
import { auth } from '../../../firebase/config';
import { useAuth } from '../../../contexts/AuthContext';

import toast from 'react-hot-toast';
import { getCustomerDisplayName } from 'dh-shared/src/utils/customerUtils';

export default function OrderDetailModal(props) {
    const { 
        selectedOrder, 
        activeTab, 
        setShowPrintPreview, 
        onResumeDraft, 
        executeVoidOrder, 
        handleDeleteOrder, 
        isVoiding, 
        handleCloseModal,
        setActiveTab
    } = props;
    const { profile } = useAuth();
    const [trackingInput, setTrackingInput] = useState(selectedOrder?.trackingNumber || '');
    const [courierInput, setCourierInput] = useState(selectedOrder?.shippingMethod || selectedOrder?.courier || '');
    const [isUpdatingShipping, setIsUpdatingShipping] = useState(false);
    
    // 👤 First-Touch: เมื่อเปิดดูบิลหน้าเว็บ คนแรกที่เปิดจะเป็นผู้รับผิดชอบทันที
    useEffect(() => {
        if (!selectedOrder) return;
        const isWebOrder = Boolean(selectedOrder.isWebOrder || selectedOrder.channel === 'storefront' || selectedOrder.source === 'storefront');
        if (isWebOrder && !selectedOrder.staffNickname && !selectedOrder.openedBy) {
            const currentStaffUid = auth?.currentUser?.uid || profile?.uid;
            const currentStaffName = profile?.nickname || profile?.displayName || auth?.currentUser?.displayName || 'พนักงาน';
            if (currentStaffUid) {
                billingStatusTransaction.assignStaffHandler(selectedOrder.id || selectedOrder.orderId, currentStaffUid, currentStaffName)
                    .then(res => {
                        if (res?.assigned) {
                            toast.success(`คุณ (${currentStaffName}) รับผิดชอบบิลนี้แล้ว`, { id: `staff-modal-assign-${selectedOrder.id}` });
                        }
                    })
                    .catch(err => console.warn("Failed to assign staff in modal:", err));
            }
        }
    }, [selectedOrder?.id, selectedOrder?.orderId, profile]);

    if (!selectedOrder) return null;
    



    const handleMarkAsShipped = async () => {
        if (!trackingInput.trim() || !courierInput.trim()) {
            toast.error('กรุณากรอกบริษัทขนส่งและเลขพัสดุให้ครบถ้วน');
            return;
        }
        setIsUpdatingShipping(true);
        try {
            await billingStatusTransaction.markOrderAsShipped(selectedOrder.id, trackingInput, courierInput, auth.currentUser?.uid);
            toast.success('แจ้งจัดส่งสำเร็จ!');
            handleCloseModal(); // ปิด Modal หลังจากอัปเดตสำเร็จ
        } catch (error) {
            console.error("Failed to mark order as shipped:", error);
        } finally {
            setIsUpdatingShipping(false);
        }
    };

    const handleMarkAsCompleted = async () => {
        setIsUpdatingShipping(true);
        try {
            await billingStatusTransaction.markOrderAsCompleted(selectedOrder.id, auth.currentUser?.uid);
            toast.success('ส่งมอบสินค้าให้ลูกค้าเรียบร้อย!');
            handleCloseModal();
        } catch (error) {
            console.error("Failed to mark order as completed:", error);
        } finally {
            setIsUpdatingShipping(false);
        }
    };

    const handleCopyId = (e, text) => {
        e.stopPropagation();
        navigator.clipboard.writeText(text);
        const btn = e.currentTarget;
        const originalHtml = btn.innerHTML;
        btn.innerHTML = `<span class="text-emerald-500 flex items-center gap-1"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg> คัดลอกแล้ว!</span>`;
        setTimeout(() => { btn.innerHTML = originalHtml; }, 1500);
    };

    const orderStat = (selectedOrder.orderStatus || selectedOrder.status || '').toLowerCase();
    const paymentStat = (selectedOrder.paymentStatus || '').toLowerCase();
    const isCancelled = orderStat === 'cancelled' || orderStat === 'void';
    const isPaid = paymentStat === 'paid' || orderStat === 'paid';
    const hasTracking = Boolean(selectedOrder.trackingNumber || selectedOrder.trackingNo || selectedOrder.shippingTracking);
    const isShipped = orderStat === 'shipped' || orderStat === 'completed' || hasTracking;
    
    const customerName = getCustomerDisplayName(selectedOrder.customer, 'ลูกค้าทั่วไป (Walk-in)');
    const customerPhone = selectedOrder.customer?.phone || selectedOrder.walkInPhone || '-';
    
    // Formatting date safely
    let formattedDate = 'N/A';
    const dateSource = selectedOrder.createdAt || selectedOrder.updatedAt || selectedOrder.date;
    if (dateSource) {
        if (typeof dateSource.toDate === 'function') {
            formattedDate = dateSource.toDate().toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' });
        } else if (dateSource.seconds) {
            formattedDate = new Date(dateSource.seconds * 1000).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' });
        } else {
            const d = new Date(dateSource);
            if (!isNaN(d.getTime())) {
                formattedDate = d.toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' });
            }
        }
    }



    const isWebOrder = Boolean(selectedOrder.isWebOrder || selectedOrder.channel === 'storefront' || selectedOrder.source === 'storefront');
    const hasSlip = Boolean(selectedOrder.paymentSlipUrl || selectedOrder.slipUrl || selectedOrder.slipImage);
    const isOnAccount = !isCancelled && !isPaid && (orderStat === 'on_account' || paymentStat === 'on_account');
    const isAwaitingSlip = isWebOrder && !isPaid && !isCancelled && !isOnAccount && (hasSlip || paymentStat === 'pending_verification' || orderStat === 'pending_payment_verification');
    const isDraft = !isCancelled && !isPaid && !isOnAccount && !isAwaitingSlip && (orderStat === 'draft' || paymentStat === 'draft' || selectedOrder.isDraft === true || (!isWebOrder && String(selectedOrder.orderId || '').startsWith('DH-TEMP-')));
    const hasVatOrTaxInvoice = Boolean(
        selectedOrder.hasPendingTax ||
        selectedOrder.taxInvoiceStatus === 'pending' ||
        selectedOrder.taxInvoiceStatus === 'issued' ||
        selectedOrder.taxInvoiceStatus === 'need_customer_info' ||
        selectedOrder.taxInvoiceNeedInfo ||
        selectedOrder.taxInvoiceRequested ||
        selectedOrder.requestTaxInvoice ||
        selectedOrder.isTaxRequested ||
        selectedOrder.customer?.isTaxRequested ||
        selectedOrder.taxInvoiceUrl ||
        selectedOrder.taxInvoice ||
        selectedOrder.taxData ||
        selectedOrder.vatType === 'include' ||
        selectedOrder.vatType === 'exclude' ||
        Number(selectedOrder.vatAmount || selectedOrder.totals?.vatAmount || 0) > 0
    );
    const modalTaxStatus = selectedOrder.taxInvoiceStatus || (selectedOrder.taxInvoiceUrl ? 'issued' : (hasVatOrTaxInvoice ? 'pending' : null));

    return (
        <div 
            onClick={handleCloseModal} 
            className="fixed inset-0 bg-black/60 backdrop-blur-xs z-100 flex items-center justify-center p-2 sm:p-4 cursor-pointer"
        >
            <div 
                onClick={(e) => e.stopPropagation()} 
                className="bg-(--dh-bg-base) w-full max-w-5xl h-[90vh] md:h-[85vh] rounded-xs shadow-2xl overflow-hidden flex flex-col relative text-(--dh-text-main) border border-(--dh-border) animate-in fade-in zoom-in-95 duration-200 cursor-default"
            >
                
                <OrderActions {...props} />
                
                <div className="flex-1 overflow-hidden p-2 sm:p-3 bg-(--dh-bg-base) relative flex flex-col">
                    {activeTab === 'detail' && (
                        <div className="w-full h-full flex flex-col gap-2">
                            
                            {/* Horizontal Info Bar */}
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-2 shrink-0">
                                
                                {/* 1. Invoice Info */}
                                <div className="bg-(--dh-bg-surface) rounded-xs p-3 border border-(--dh-border) shadow-xs flex flex-col gap-2">
                                    <div className="flex items-center gap-2">
                                        <div className="w-8 h-8 bg-(--dh-bg-base) rounded-sm border border-(--dh-border) flex items-center justify-center shrink-0">
                                            <img src="/dh-logo.png" alt="DH" className="w-6 h-6 object-contain" onError={(e) => e.target.style.display='none'}  loading="lazy" />
                                        </div>
                                        <div>
                                            <h1 className="text-sm font-black text-(--dh-text-main) leading-none">ใบเสร็จรับเงิน</h1>
                                            <div className="flex items-center gap-2 mt-1">
                                                <div className="flex items-center gap-1 font-mono text-xs font-bold text-(--dh-text-muted)">
                                                    <Receipt size={12}/> {selectedOrder.orderId}
                                                </div>
                                                {Boolean(selectedOrder.isWebOrder || selectedOrder.channel === 'storefront' || selectedOrder.source === 'storefront') && (
                                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded-xs bg-cyan-600 text-white font-black text-[9.5px] tracking-wide shadow-xs border border-cyan-700 shrink-0" title="ออเดอร์สั่งซื้อผ่านระบบหน้าเว็บไซต์">
                                                        <Globe size={10} strokeWidth={2.5}/> หน้าเว็บ
                                                    </span>
                                                )}
                                                {hasVatOrTaxInvoice && (
                                                    <span
                                                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs font-black text-[10px] tracking-wide border shrink-0 ${
                                                            (modalTaxStatus === 'need_customer_info' || selectedOrder.taxInvoiceNeedInfo)
                                                                ? 'bg-amber-100 text-amber-800 border-amber-300'
                                                                : modalTaxStatus === 'issued'
                                                                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                                                    : 'bg-teal-100 text-teal-800 border-teal-300'
                                                        }`}
                                                        title="บิลนี้มีการออกใบกำกับภาษี"
                                                    >
                                                        🧾 {modalTaxStatus === 'issued' ? 'ออกใบกำกับภาษีแล้ว' : (modalTaxStatus === 'need_customer_info' || selectedOrder.taxInvoiceNeedInfo ? 'รอข้อมูลใบกำกับภาษี' : 'ออกใบกำกับภาษี')}
                                                    </span>
                                                )}
                                                <button onClick={(e) => handleCopyId(e, selectedOrder.orderId)} className="text-[10px] text-blue-500 hover:text-blue-600 font-bold flex items-center gap-0.5">
                                                    <Copy size={10}/> คัดลอก
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex justify-between items-center text-xs border-t border-(--dh-border) pt-2 mt-auto">
                                        <div className="flex items-center gap-1 text-(--dh-text-muted) font-bold">
                                            <CalendarDays size={12}/> {formattedDate}
                                        </div>
                                        {isCancelled ? (
                                            <span className="px-2 py-0.5 rounded-sm bg-rose-500/10 text-rose-600 border border-rose-500/20 text-[10px] font-black">ยกเลิกแล้ว</span>
                                        ) : isAwaitingSlip ? (
                                            <span className="px-2 py-0.5 rounded-sm bg-blue-500/10 text-blue-600 border border-blue-500/20 text-[10px] font-black flex items-center gap-1"><Clock size={10}/> รอตรวจสอบสลิป ⌛</span>
                                        ) : isOnAccount ? (
                                            <span className="px-2 py-0.5 rounded-sm bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 text-[10px] font-black flex items-center gap-1"><Clock size={10}/> ลูกค้าเครดิต (ยังไม่โอน)</span>
                                        ) : isDraft ? (
                                            <span className="px-2 py-0.5 rounded-sm bg-orange-500/10 text-orange-500 dark:text-orange-400 border border-orange-500/20 text-[10px] font-black flex items-center gap-1"><Clock size={10}/> ฉบับร่าง (Draft)</span>
                                        ) : isShipped ? (
                                            <span className="px-2 py-0.5 rounded-sm bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 text-[10px] font-black">ส่งแล้ว 🚚</span>
                                        ) : orderStat === 'approved' ? (
                                            <span className="px-2 py-0.5 rounded-sm bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 text-[10px] font-black">print แล้ว 🖨️</span>
                                        ) : isPaid ? (
                                            <span className="px-2 py-0.5 rounded-sm bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 text-[10px] font-black">{String(selectedOrder.paymentMethod || '').toLowerCase() === 'cash' ? 'เงินสด ✅' : 'โอนแล้ว ✅'}</span>
                                        ) : (
                                            <span className="px-2 py-0.5 rounded-sm bg-amber-500/10 text-amber-700 border border-amber-500/20 text-[10px] font-black flex items-center gap-1"><Clock size={10}/> ยังไม่โอน</span>
                                        )}
                                    </div>
                                    <div className="flex justify-between items-center text-xs border-t border-(--dh-border) pt-1.5 text-(--dh-text-muted)">
                                        <span className="font-bold flex items-center gap-1"><User size={11} className="text-slate-400" /> เจ้าหน้าที่:</span>
                                        {(() => {
                                            const isWeb = Boolean(selectedOrder.isWebOrder || selectedOrder.channel === 'storefront' || selectedOrder.source === 'storefront');
                                            const rawStaff = selectedOrder.staffNickname || selectedOrder.actorName;
                                            const effectiveStaff = (rawStaff && rawStaff !== 'POS' && rawStaff !== 'System' && rawStaff !== 'ลูกค้าหน้าเว็บ') ? rawStaff : null;

                                            if (isWeb && !effectiveStaff) {
                                                return <span className="text-yellow-400 font-black text-xs drop-shadow-xs">🔴ไม่มีผู้รับงาน</span>;
                                            }

                                            return <span className="font-bold text-(--dh-text-main)">{effectiveStaff || 'พนักงาน'}</span>;
                                        })()}
                                    </div>
                                </div>

                                    {/* 2. Customer Info */}
                                    <div className="bg-(--dh-bg-surface) rounded-xs p-3 border border-(--dh-border) shadow-xs flex flex-col gap-1.5 relative overflow-hidden">
                                        <div className="absolute top-0 left-0 w-1 h-full bg-blue-500"></div>
                                        <h3 className="text-[10px] font-black text-(--dh-text-muted) uppercase tracking-wider flex items-center gap-1">
                                            <User size={12}/> ข้อมูลลูกค้า
                                        </h3>
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <div className="font-black text-sm text-(--dh-text-main) truncate" title={customerName}>
                                                {customerName}
                                            </div>
                                            {selectedOrder.customer?.role && (
                                                <span className="text-[9px] font-black uppercase bg-blue-500/10 text-blue-600 border border-blue-500/20 px-1.5 py-0.5 rounded-sm">
                                                    {selectedOrder.customer.role}
                                                </span>
                                            )}
                                            {selectedOrder.customer?.tier && (
                                                <span className="text-[9px] font-black uppercase bg-purple-500/10 text-purple-600 border border-purple-500/20 px-1.5 py-0.5 rounded-sm">
                                                    {selectedOrder.customer.tier}
                                                </span>
                                            )}
                                            {selectedOrder.customer?.dealerTier && (
                                                <span className="text-[9px] font-black uppercase bg-orange-500/10 text-orange-600 border border-orange-500/20 px-1.5 py-0.5 rounded-sm">
                                                    {selectedOrder.customer.dealerTier}
                                                </span>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-1.5 text-xs text-(--dh-text-muted) font-bold">
                                            <Phone size={12}/> {customerPhone}
                                        </div>
                                        {(() => {
                                            const method = (selectedOrder.shippingMethod || '').toLowerCase();
                                            const shippingCost = Number(selectedOrder.shippingFee || selectedOrder.shippingCost || selectedOrder.totals?.shippingCost || selectedOrder.totals?.shipping || 0);
                                            const isDelivery = selectedOrder.fulfillmentType === 'Delivery' || (method !== 'pickup' && !method.includes('รับหน้าร้าน') && (method || shippingCost > 0));
                                            return isDelivery && selectedOrder.shippingAddress && (
                                                <div className="text-[11px] text-(--dh-text-muted) leading-tight line-clamp-2 mt-1 border-t border-(--dh-border) pt-1.5" title={`${selectedOrder.shippingAddress.address} ${selectedOrder.shippingAddress.subDistrict || ''} ${selectedOrder.shippingAddress.district || ''} ${selectedOrder.shippingAddress.province || ''} ${selectedOrder.shippingAddress.zipCode || ''}`}>
                                                    <span className="font-bold text-blue-500">ที่อยู่:</span> {selectedOrder.shippingAddress.address} {selectedOrder.shippingAddress.subDistrict} {selectedOrder.shippingAddress.district} {selectedOrder.shippingAddress.province} {selectedOrder.shippingAddress.zipCode}
                                                </div>
                                            );
                                        })()}
                                    </div>

                                    {/* 3. Fulfillment Info */}
                                    <div className="bg-(--dh-bg-surface) rounded-xs p-3 border border-(--dh-border) shadow-xs flex flex-col gap-1.5">
                                        <h3 className="text-[10px] font-black text-(--dh-text-muted) uppercase tracking-wider flex items-center gap-1">
                                            <MapPin size={12}/> การจัดส่ง
                                        </h3>
                                        <div className="font-bold text-xs text-(--dh-text-main)">
                                            {(() => {
                                                const method = (selectedOrder.shippingMethod || '').toLowerCase();
                                                const shippingCost = Number(selectedOrder.shippingFee || selectedOrder.shippingCost || selectedOrder.totals?.shippingCost || selectedOrder.totals?.shipping || 0);
                                                const isDelivery = selectedOrder.fulfillmentType === 'Delivery' || (method !== 'pickup' && !method.includes('รับหน้าร้าน') && (method || shippingCost > 0));
                                                
                                                return isDelivery ? (
                                                    <div className="flex flex-col gap-1 w-full">
                                                        <span className="text-blue-500">ส่งพัสดุเอกชน ({selectedOrder.shippingMethod || selectedOrder.courier || 'N/A'})</span>
                                                    {selectedOrder.trackingNumber ? (
                                                        <span className="font-mono text-[10px] bg-(--dh-bg-base) px-1.5 py-0.5 rounded-sm border border-(--dh-border) mt-1 w-max">
                                                            Track: {selectedOrder.trackingNumber}
                                                        </span>
                                                    ) : (isPaid || orderStat === 'approved') && orderStat !== 'completed' && orderStat !== 'shipped' && !isCancelled ? (
                                                        <div className="mt-2 pt-2 border-t border-(--dh-border) w-full">
                                                            <p className="text-[10px] font-bold text-(--dh-text-muted) mb-1">แจ้งเลขพัสดุ:</p>
                                                            <div className="flex flex-col gap-1.5">
                                                                <input 
                                                                    type="text" 
                                                                    placeholder="บริษัทขนส่ง" 
                                                                    value={courierInput}
                                                                    onChange={(e) => setCourierInput(e.target.value)}
                                                                    className="text-xs px-2 py-1 bg-(--dh-bg-base) border border-(--dh-border) rounded-xs focus:outline-hidden focus:border-blue-500 w-full"
                                                                />
                                                                <input 
                                                                    type="text" 
                                                                    placeholder="เลขพัสดุ (Tracking No.)" 
                                                                    value={trackingInput}
                                                                    onChange={(e) => setTrackingInput(e.target.value)}
                                                                    className="text-xs px-2 py-1 bg-(--dh-bg-base) border border-(--dh-border) rounded-xs focus:outline-hidden focus:border-blue-500 w-full font-mono"
                                                                />
                                                                <button 
                                                                    onClick={handleMarkAsShipped}
                                                                    disabled={isUpdatingShipping}
                                                                    className="mt-1 w-full flex items-center justify-center gap-1 bg-indigo-600 hover:bg-indigo-700 text-white px-2 py-1.5 rounded-xs font-bold text-xs transition-colors disabled:opacity-50"
                                                                >
                                                                    {isUpdatingShipping ? <Loader2 size={12} className="animate-spin" /> : <Package size={12} />}
                                                                    ยืนยันการจัดส่ง
                                                                </button>
                                                            </div>
                                                        </div>
                                                    ) : null}
                                                </div>
                                            ) : (
                                                <div className="flex flex-col gap-1 w-full">
                                                    <span>รับหน้าร้าน (Store Pickup)</span>
                                                    {selectedOrder.shippingAddress && (
                                                        <div className="text-[10px] text-(--dh-text-muted) font-normal mt-1 leading-relaxed border-t border-(--dh-border) pt-1.5">
                                                            <span className="font-bold text-blue-500 block mb-0.5">ที่อยู่สาขา:</span>
                                                            {selectedOrder.shippingAddress.address} {selectedOrder.shippingAddress.subDistrict || ''} {selectedOrder.shippingAddress.district || ''} {selectedOrder.shippingAddress.province || ''} {selectedOrder.shippingAddress.zipCode || ''}
                                                        </div>
                                                    )}
                                                {(isPaid || orderStat === 'approved') && orderStat !== 'completed' && orderStat !== 'shipped' && !isCancelled && (
                                                    <button 
                                                        onClick={handleMarkAsCompleted}
                                                        disabled={isUpdatingShipping}
                                                        className="mt-2 w-full flex items-center justify-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white px-2 py-1.5 rounded-xs font-bold text-xs transition-colors disabled:opacity-50"
                                                    >
                                                        {isUpdatingShipping ? <Loader2 size={12} className="animate-spin" /> : <CheckCircle size={12} />}
                                                        มอบสินค้าให้ลูกค้าแล้ว
                                                    </button>
                                                )}
                                            </div>
                                        ); })()}
                                    </div>
                                    {selectedOrder.billNote && (
                                        <div className="mt-auto pt-1.5 border-t border-(--dh-border)">
                                            <div className="text-[10px] font-bold text-orange-600 bg-orange-500/10 px-2 py-1 rounded-sm border border-orange-500/20 italic truncate" title={selectedOrder.billNote}>
                                                หมายเหตุ: {selectedOrder.billNote}
                                            </div>
                                        </div>
                                    )}
                                </div>

                            </div>

                            {/* Full Width Order Items Summary */}
                            <div className="flex-1 min-h-0 w-full h-full flex flex-col">
                                <OrderSummary 
                                    selectedOrder={selectedOrder} 
                                    isCancelled={isCancelled} 
                                    paymentStat={paymentStat} 
                                    orderStat={orderStat} 
                                />
                            </div>
                        </div>
                    )}

                    {activeTab === 'history' && (
                        <div className="w-full h-full flex flex-col overflow-hidden">
                            <OrderHistoryTab selectedOrder={selectedOrder} />
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

