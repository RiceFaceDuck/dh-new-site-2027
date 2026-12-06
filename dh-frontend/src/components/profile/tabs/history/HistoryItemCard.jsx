import React, { useState, useEffect } from 'react';
import { Wrench, ArrowLeftRight, Package, FileText, AlertCircle, Check, Copy, ExternalLink, Truck } from 'lucide-react';
import {
  copyTextSafely,
  extractTrackingNumber,
  getCourierVisualInfo
} from 'dh-shared/src/utils/shippingTrackingUtils';
import { getStatusDisplay } from './HistoryStatusUtil';
import { getProductImageBySku } from '../../../../services/storefrontCatalogService';

const HistoryItemCard = ({
  order,
  isExpanded,
  toggleOrderDetails,
  handleCancelOrder,
  cancellingOrderId,
  setSelectedOrder,
  openServiceModal,
  onOpenTaxModal
}) => {
  const [copyStatus, setCopyStatus] = useState(false);
  const [cachedImages, setCachedImages] = useState({});

  useEffect(() => {
    let isMounted = true;
    const missingSkus = (order.items || [])
      .filter(item => !item.image && !item.imageUrl)
      .map(item => String(item.sku || item.id || '').trim().toUpperCase())
      .filter(Boolean);

    if (missingSkus.length > 0) {
      Promise.all(missingSkus.map(async (sku) => {
        const img = await getProductImageBySku(sku);
        return { sku, img };
      })).then(results => {
        if (!isMounted) return;
        const imgMap = {};
        results.forEach(({ sku, img }) => {
          if (img) imgMap[sku] = img;
        });
        if (Object.keys(imgMap).length > 0) {
          setCachedImages(prev => ({ ...prev, ...imgMap }));
        }
      }).catch(() => {});
    }

    return () => { isMounted = false; };
  }, [order.items]);

  const handleCopyTracking = async (e, trackingNum) => {
    e.stopPropagation();
    const ok = await copyTextSafely(trackingNum);
    if (ok) {
      setCopyStatus(true);
      setTimeout(() => setCopyStatus(false), 2000);
    }
  };

  const trackingNumber = extractTrackingNumber(order);
  const courierInfo = getCourierVisualInfo(order);
  const trackingUrl = trackingNumber ? courierInfo.getTrackingUrl(trackingNumber) : '';

  const statusObj = getStatusDisplay(order.status, order);
  const itemsList = order.items?.map(i => i.name).join(', ') || 'ไม่มีรายการสินค้า';
  
  const displayOrderId = order.orderId && order.orderId.startsWith('DH-') 
    ? order.orderId 
    : `#${(order.orderId || order.id)?.slice(-8).toUpperCase()}`;

  const finalPayable = Number(order.netTotal ?? order.finalTotal ?? order.summary?.finalTotal ?? order.summary?.netTotal ?? order.totals?.netTotal ?? order.totals?.grandTotal ?? order.totals?.finalTotal ?? (order.items?.reduce((sum, item) => sum + (Number(item.price || 0) * Number(item.qty || item.quantity || 1)), 0) || 0));

  return (
    <div className={`bg-white border transition-all duration-300 rounded-md p-4 sm:p-5 shadow-sm hover:shadow-md ${isExpanded ? 'border-indigo-400 ring-2 ring-indigo-500/10' : 'border-slate-200/90 hover:border-slate-300'}`}>
      
      {/* Order Header Summary */}
      <div className="flex flex-col sm:flex-row justify-between items-start gap-3 pb-3 mb-3 border-b border-slate-200/80">
        <div>
          <h3 className="text-base font-bold text-gray-900">ออเดอร์ {displayOrderId}</h3>
          <p className="text-xs text-gray-500 mt-0.5">สั่งซื้อเมื่อ: {order.createdAt?.toDate ? order.createdAt.toDate().toLocaleString() : 'N/A'}</p>
        </div>
        <div className="flex flex-col sm:items-end gap-1.5">
            <span data-testid="order-status" className={`px-3 py-1.5 text-xs font-bold rounded-full border w-max ${statusObj.color}`}>
              {statusObj.text}
            </span>
            {/* ป้ายกำกับขอใบกำกับภาษี / ดาวน์โหลด / ขอข้อมูลใหม่ */}
            {(order.taxInvoiceStatus === 'need_customer_info' || order.taxInvoiceNeedInfo) ? (
              <button 
                type="button"
                onClick={(e) => { e.stopPropagation(); if (onOpenTaxModal) onOpenTaxModal(order); }}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 bg-amber-100 hover:bg-amber-200 border border-amber-300 px-2.5 py-0.5 rounded-full shadow-xs cursor-pointer transition-transform hover:scale-105"
                title="คลิกเพื่อระบุข้อมูลใบกำกับภาษีใหม่"
              >
                <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                ⚠️ ขอข้อมูลภาษีใหม่ (คลิกเพื่อแก้)
              </button>
            ) : order.taxInvoiceUrl ? (
              <a 
                href={order.taxInvoiceUrl} 
                target="_blank" 
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center gap-1 text-[10.5px] font-bold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 px-2.5 py-0.5 rounded-full shadow-xs cursor-pointer transition-colors"
                title="คลิกเพื่อเปิดดู/ดาวน์โหลดใบกำกับภาษี"
              >
                <FileText className="w-3.5 h-3.5 text-teal-600" />
                📄 มีใบกำกับภาษี (ดาวน์โหลด)
              </a>
            ) : (order.taxInvoice || order.taxData || order.hasPendingTax || order.isTaxInvoice || order.taxInvoiceStatus === 'pending') ? (
              <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-teal-700 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded-full">
                <FileText className="w-3 h-3 text-teal-600" />
                ขอใบกำกับภาษี (รอดำเนินการ)
              </span>
            ) : null}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
        <div className="flex-1">
          <p className="text-sm text-gray-700 line-clamp-2">
            <span className="font-semibold text-gray-900">สินค้า: </span>
            {itemsList}
          </p>
          <div className="flex items-center flex-wrap gap-2 mt-2">
            <p className="text-base text-indigo-700 font-black">
              ยอดชำระสุทธิ: ฿{finalPayable.toLocaleString()}
            </p>
            {order.status !== 'cancelled' && order.status !== 'void' && Number(order.earnedPoints || 0) > 0 && (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                🌟 ได้รับ +{Number(order.earnedPoints).toLocaleString('th-TH', { maximumFractionDigits: 2 })} แต้ม
              </span>
            )}
          </div>

          {trackingNumber && (
            <div className="inline-flex flex-wrap items-center gap-2 mt-2.5 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold border ${courierInfo.badgeClass}`}>
                <Truck className="w-3 h-3" />
                {courierInfo.label}
              </span>
              <span className="font-mono font-bold text-slate-800 tracking-wide select-all">
                {trackingNumber}
              </span>
              <button
                type="button"
                onClick={(e) => handleCopyTracking(e, trackingNumber)}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-semibold transition-colors cursor-pointer ${
                  copyStatus
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {copyStatus ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copyStatus ? 'คัดลอกแล้ว' : 'คัดลอก'}
              </button>
              {trackingUrl && (
                <a
                  href={trackingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 text-[11px] font-semibold transition-colors"
                >
                  <ExternalLink className="w-3 h-3" />
                  ติดตามพัสดุ
                </a>
              )}
            </div>
          )}
        </div>
        
        {/* ปุ่ม Action */}
        <div className="w-full sm:w-auto flex flex-col sm:flex-row gap-2 mt-2 sm:mt-0">
          {['awaiting_wholesale_price', 'pending_payment'].includes(order.status) && (
            <button 
              onClick={() => handleCancelOrder(order.id)}
              disabled={cancellingOrderId === order.id}
              className="w-full sm:w-auto px-4 py-2.5 bg-red-50 hover:bg-red-100 text-red-600 text-sm font-semibold border border-red-200 rounded-lg transition-colors flex items-center justify-center gap-1.5"
            >
                ยกเลิกคำสั่งซื้อ
            </button>
          )}
          <button 
            onClick={() => toggleOrderDetails(order.id)}
            className="w-full sm:w-auto px-4 py-2.5 bg-gray-50 hover:bg-gray-100 text-gray-700 text-sm font-semibold border border-gray-200 rounded-lg transition-colors flex items-center justify-center gap-1.5"
          >
            {isExpanded ? 'ซ่อนรายละเอียด' : 'ดูรายละเอียด'}
            <svg className={`w-4 h-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
          </button>

          {order.status === 'pending_payment' && (
            <button 
              onClick={() => setSelectedOrder(order)}
              className="w-full sm:w-auto px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-lg shadow-xs transition-transform active:scale-95 flex items-center justify-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
              แจ้งชำระเงิน
            </button>
          )}
        </div>
      </div>

      {/* 📋 รายละเอียดออเดอร์ (Expandable Details) */}
      {isExpanded && (
        <div className="mt-4 pt-4 border-t border-slate-200 animate-in fade-in slide-in-from-top-2">
          
          {/* 🚚 ระบบแสดงเลขพัสดุ (Clean Premium Card) */}
          {trackingNumber && (
            <div className="mb-5 bg-white border border-slate-200 border-l-4 border-l-emerald-500 rounded-lg p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xs">
              <div className="flex items-start gap-3">
                <div className="p-2 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-600 shrink-0">
                  <Truck className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-semibold text-slate-500">หมายเลขพัสดุของคุณ</span>
                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold border ${courierInfo.badgeClass}`}>
                      {courierInfo.label}
                    </span>
                  </div>
                  <p className="text-lg sm:text-xl font-bold font-mono text-slate-900 tracking-wide select-all">
                    {trackingNumber}
                  </p>
                </div>
              </div>

              <div className="w-full sm:w-auto flex items-center gap-2">
                <button
                  type="button"
                  onClick={(e) => handleCopyTracking(e, trackingNumber)}
                  className={`flex-1 sm:flex-initial px-3.5 py-2 border text-xs sm:text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                    copyStatus
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {copyStatus ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copyStatus ? 'คัดลอกสำเร็จ' : 'คัดลอกเลขพัสดุ'}
                </button>
                {trackingUrl && (
                  <a
                    href={trackingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="flex-1 sm:flex-initial px-3.5 py-2 border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs sm:text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5"
                  >
                    <ExternalLink className="w-4 h-4" />
                    ติดตามพัสดุ
                  </a>
                )}
              </div>
            </div>
          )}

          <h4 className="font-bold text-gray-800 text-sm mb-3 flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span> รายการสินค้าที่สั่งซื้อ
          </h4>
          
          {/* List Items */}
          <div className="space-y-3 mb-5 max-h-64 overflow-y-auto pr-2 custom-scrollbar">
            {order.items?.map((item, idx) => {
              const itemQuantity = Number(item.qty ?? item.quantity ?? 1);
              const approvedPrice = order.totals?.wholesaleDetails?.approvedPrices?.[idx];
              const isWholesaleApplied = approvedPrice !== undefined && approvedPrice < item.price;
              const priceToShow = isWholesaleApplied ? approvedPrice : (item.price || 0);
              const lineTotal = Number(item.total ?? (priceToShow * itemQuantity));
              const itemSku = String(item.sku || item.id || '').trim().toUpperCase();
              const displayImage = item.image || item.imageUrl || cachedImages[itemSku] || null;

              return (
                <div key={idx} className="flex gap-3 text-sm bg-gray-50/70 p-3 rounded-md border border-slate-200">
                  <div className="w-14 h-14 bg-white rounded-lg border border-gray-200 overflow-hidden shrink-0 shadow-xs flex items-center justify-center">
                    {displayImage ? (
                      <img src={displayImage} alt={item.name} className="w-full h-full object-contain" loading="lazy" />
                    ) : (
                      <Package className="w-6 h-6 text-slate-300" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-800 line-clamp-1">{item.name}</p>
                    <div className="flex justify-between mt-1.5 items-end">
                      <span className="text-gray-500 bg-gray-200/60 px-2 py-0.5 rounded-sm font-medium text-xs">x{itemQuantity}</span>
                      
                      {isWholesaleApplied ? (
                        <div className="flex flex-col items-end">
                          <span className="text-xs text-gray-400 line-through">ปกติ: ฿{(item.price * itemQuantity).toLocaleString()}</span>
                          <span className="font-bold text-indigo-600">ราคาส่ง: ฿{(priceToShow * itemQuantity).toLocaleString()}</span>
                        </div>
                      ) : (
                        <span className="font-bold text-gray-900">฿{lineTotal.toLocaleString()}</span>
                      )}
                    </div>
                    {/* Action Buttons for Claim/Return */}
                    {['shipped', 'completed'].includes(order.status) && (
                      <div className="flex gap-2 mt-3 pt-3 border-t border-slate-200">
                        <button onClick={(e) => { e.stopPropagation(); openServiceModal('claim', { ...item, quantity: itemQuantity }, order); }} className="px-3 py-1.5 bg-orange-50 text-orange-600 hover:bg-orange-500 hover:text-white rounded-sm text-[11px] font-bold flex items-center gap-1.5 transition-all border border-orange-200">
                          <Wrench size={12}/> แจ้งเคลม
                        </button>
                        <button onClick={(e) => { e.stopPropagation(); openServiceModal('return', { ...item, quantity: itemQuantity }, order); }} className="px-3 py-1.5 bg-purple-50 text-purple-600 hover:bg-purple-600 hover:text-white rounded-sm text-[11px] font-bold flex items-center gap-1.5 transition-all border border-purple-200">
                          <ArrowLeftRight size={12}/> แจ้งคืนสินค้า
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Order Summary Breakdown */}
          <div className="bg-indigo-50/50 rounded-md p-5 text-sm space-y-2 border border-indigo-100 text-gray-700 shadow-inner">
              <div className="flex justify-between">
                <span>ยอดรวมสินค้า</span>
                <span className="font-semibold text-gray-900">
                  ฿{Number(order.totals?.subtotal ?? order.subTotal ?? order.subtotal ?? (order.items?.reduce((s, i) => s + (Number(i.price || 0) * Number(i.qty ?? i.quantity ?? 1)), 0) || 0)).toLocaleString()}
                </span>
              </div>
              
              {order.calculationLog ? (
                <>
                  {order.calculationLog.discountAmount > 0 && (
                    <div className="flex justify-between text-green-600">
                      <span>ส่วนลด ({order.calculationLog.discountCode || 'โปรโมชั่น'})</span>
                      <span className="font-semibold">-฿{order.calculationLog.discountAmount.toLocaleString()}</span>
                    </div>
                  )}
                  {order.calculationLog.usedWallet > 0 && (
                    <div className="flex justify-between text-purple-600">
                      <span>หักลบด้วยยอดเงินใน Wallet</span>
                      <span className="font-semibold">-฿{order.calculationLog.usedWallet.toLocaleString()}</span>
                    </div>
                  )}
                  {order.calculationLog.usedPoints > 0 && (
                    <div className="flex justify-between text-orange-600">
                      <span>หักลบด้วย Points สะสม</span>
                      <span className="font-semibold">-฿{order.calculationLog.usedPoints.toLocaleString()}</span>
                    </div>
                  )}
                </>
              ) : (
                (() => {
                  const subTotalVal = Number(order.totals?.subtotal ?? order.subTotal ?? order.subtotal ?? (order.items?.reduce((s, i) => s + (Number(i.price || 0) * Number(i.qty ?? i.quantity ?? 1)), 0) || 0));
                  const effectiveDiscount = Number(order.totals?.discount ?? order.overallDiscount ?? order.manualDiscount ?? order.discountTotal ?? order.discount ?? (subTotalVal > finalPayable ? (subTotalVal - finalPayable) : 0));
                  const wholesaleDiscounts = Number((order.totals?.wholesaleDetails?.itemLevelDiscount || 0) + (order.totals?.wholesaleDetails?.manualExtraDiscount || 0));
                  const displayDiscount = effectiveDiscount - wholesaleDiscounts;
                  return displayDiscount > 0 ? (
                    <div className="flex justify-between text-red-500 font-medium">
                      <span>ส่วนลดรวม / ท้ายบิล</span>
                      <span className="font-semibold">-฿{displayDiscount.toLocaleString()}</span>
                    </div>
                  ) : null;
                })()
              )}

              {(order.totals?.wholesaleDetails?.itemLevelDiscount > 0 || order.totals?.wholesaleDetails?.manualExtraDiscount > 0) && (
                <div className="flex justify-between text-indigo-700 bg-indigo-100/50 px-2.5 py-1.5 rounded-lg border border-indigo-100 mt-1">
                  <span className="font-bold flex items-center gap-1.5"><span className="text-lg leading-none">✨</span> ส่วนลดราคาส่ง (อนุมัติแล้ว)</span>
                  <span className="font-black">-฿{((order.totals?.wholesaleDetails?.itemLevelDiscount || 0) + (order.totals?.wholesaleDetails?.manualExtraDiscount || 0)).toLocaleString()}</span>
                </div>
              )}

              <div className="flex justify-between mt-1">
                <span>ค่าจัดส่ง</span>
                {(() => {
                  const shipVal = order.totals?.shipping ?? order.totals?.shippingCost ?? order.shippingFee ?? order.shippingCost ?? 0;
                  return <span>{shipVal === 0 ? <span className="text-green-600 font-bold bg-green-50 px-2 py-0.5 rounded-sm">ส่งฟรี</span> : `฿${Number(shipVal).toLocaleString()}`}</span>;
                })()}
              </div>

              {(() => {
                const insuranceCost = Number(order.totals?.insuranceCost || (order.otherFeeName?.includes('ประกัน') ? order.otherFeeAmount : 0) || 0);
                return insuranceCost > 0 ? (
                  <div className="flex justify-between mt-1 text-slate-700 font-medium">
                    <span className="flex items-center gap-1 text-[13px]">🛡️ ค่าประกันภัยจัดส่ง</span>
                    <span className="text-[13px]">฿{insuranceCost.toLocaleString()}</span>
                  </div>
                ) : null;
              })()}
              
              <div className="flex justify-between items-end font-black text-indigo-950 text-base pt-3 border-t-2 border-indigo-100 border-dashed mt-3">
                <span>ยอดชำระสุทธิ</span>
                <span className="text-2xl text-indigo-700">฿{finalPayable.toLocaleString()}</span>
              </div>
          </div>

          {/* 📄 ระบบใบกำกับภาษีและดาวน์โหลดเอกสาร (อัปเดตครบวงจร) */}
          {order.taxInvoiceUrl ? (
            <div className="mt-4 p-4 bg-teal-50/70 border border-teal-200 rounded-md flex flex-col sm:flex-row items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-teal-100 text-teal-700 rounded-lg">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-teal-800">ใบกำกับภาษีพร้อมให้ดาวน์โหลดแล้ว</p>
                  <p className="text-[11px] text-teal-600">เอกสารภาษีอิเล็กทรอนิกส์ (PDF / รูปภาพ) สำหรับเบิกจ่ายบริษัท</p>
                </div>
              </div>
              <a 
                href={order.taxInvoiceUrl} 
                target="_blank" 
                rel="noopener noreferrer"
                className="w-full sm:w-auto inline-flex justify-center items-center gap-2 px-5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-lg transition-all shadow-xs active:scale-95"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
                ดาวน์โหลดใบกำกับภาษี (PDF)
              </a>
            </div>
          ) : (order.taxInvoiceStatus === 'need_customer_info' || order.taxInvoiceNeedInfo) ? (
            <div className="mt-4 p-4 bg-amber-50 border border-amber-300 rounded-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-start gap-2.5">
                <div className="p-2 bg-amber-100 text-amber-700 rounded-lg shrink-0 mt-0.5 sm:mt-0">
                  <AlertCircle className="w-5 h-5" />
                </div>
                <div className="text-xs text-amber-900 leading-relaxed">
                  <p className="font-bold text-amber-800">เจ้าหน้าที่ขอให้ระบุข้อมูลใบกำกับภาษีใหม่อีกครั้ง</p>
                  <p className="text-gray-700 mt-0.5">{order.taxInvoiceRequestReason || 'ข้อมูลใบกำกับภาษีไม่ครบถ้วนหรือไม่ถูกต้อง กรุณากรอกใหม่อีกครั้ง'}</p>
                </div>
              </div>
              <button 
                type="button"
                onClick={() => { if (onOpenTaxModal) onOpenTaxModal(order); }}
                className="w-full sm:w-auto shrink-0 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-lg transition-all shadow-xs active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <AlertCircle className="w-4 h-4" />
                กรอกข้อมูลใหม่
              </button>
            </div>
          ) : (order.taxInvoice || order.taxData || order.hasPendingTax || order.isTaxInvoice || order.taxInvoiceStatus === 'pending') ? (
            <div className="mt-4 p-3.5 bg-slate-50 border border-slate-200 rounded-md flex items-center gap-2.5 text-xs text-gray-600">
              <FileText className="w-4 h-4 text-teal-600 shrink-0" />
              <span>
                <b>สถานะใบกำกับภาษี:</b> ท่านได้ส่งคำขอใบกำกับภาษีแล้ว อยู่ระหว่างเจ้าหน้าที่ตรวจสอบและจัดทำเอกสาร ระบบจะแสดงปุ่มดาวน์โหลดที่นี่เมื่อเอกสารเสร็จสมบูรณ์
              </span>
            </div>
          ) : null}

          {/* ที่อยู่จัดส่ง / รับหน้าร้าน */}
          {order.shippingMethod === 'pickup' ? (
            <div className="mt-5 text-sm text-gray-600 flex items-start gap-3 bg-green-50 p-4 rounded-md border border-green-100">
              <div className="p-2 bg-white rounded-lg shadow-xs">
                  <svg className="w-5 h-5 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"></path></svg>
              </div>
              <div>
                <p className="font-bold text-green-800">รับสินค้าที่สาขา (Store Pickup)</p>
                <p className="mt-1 text-green-700">สาขาเซียร์รังสิต ชั้น 3</p>
                {order.shippingAddress?.fullName && (
                  <p className="mt-1 font-medium text-green-700">ผู้มารับ: {order.shippingAddress.fullName} {order.shippingAddress.phone ? `(โทร: ${order.shippingAddress.phone})` : ''}</p>
                )}
              </div>
            </div>
          ) : order.shippingAddress ? (
            <div className="mt-5 text-sm text-gray-600 flex items-start gap-3 bg-gray-50 p-4 rounded-md border border-slate-200">
              <div className="p-2 bg-white rounded-lg shadow-xs">
                  <svg className="w-5 h-5 text-indigo-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.242-4.243a8 8 0 1111.314 0z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
              </div>
              <div>
                <p className="font-bold text-gray-900">{order.shippingAddress.fullName}</p>
                <p className="mt-1">{order.shippingAddress.address} {order.shippingAddress.subdistrict} {order.shippingAddress.district} {order.shippingAddress.province} {order.shippingAddress.zipcode}</p>
                <p className="mt-1 font-medium text-gray-700">โทร: {order.shippingAddress.phone}</p>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
};

export default React.memo(HistoryItemCard);
