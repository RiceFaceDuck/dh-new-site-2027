import React from 'react';
import { Wrench, ArrowLeftRight, Undo2, Printer, X } from 'lucide-react';
import { getStatusDisplay } from '../../utils/claimFormatters';
import { useClaimDetailController } from '../../hooks/useClaimDetailController';

import CustomerInfo from './CustomerInfo';
import ProductInfo from './ProductInfo';
import ImageGallery from './ImageGallery';
import ModalFooter from './ModalFooter';
import ClaimStepper from './ClaimStepper';
import ApproveModal from './ApproveModal';
import PremiumDialog from '../../../../components/common/PremiumDialog';
import GuidePanel from '../../../../components/common/GuidePanel';

export default function ClaimDetailModal({ 
  selectedRequest, 
  setSelectedRequest, 
  handlePrint, 
  handleQuickCopy, 
  copiedText,
  customerProfile: preloadedCustomerProfile = null,
  warrantyConfig: initialWarrantyConfig = null
}) {
  const {
    trackingNo,
    setTrackingNo,
    isClosing,
    dialogConfig,
    warrantyConfig,
    freebieReturned,
    setFreebieReturned,
    freebiePenaltyAmount,
    setFreebiePenaltyAmount,
    handleClose,
    isManager,
    isProcessing,
    onAskCancel,
    onAskApprove,
    onAskMarkArrived,
    onAskComplete,
    onAskReject,
    isApproveModalOpen,
    setIsApproveModalOpen,
    customerProfile,
    handleConfirmApprove
  } = useClaimDetailController(
    selectedRequest, 
    setSelectedRequest, 
    handlePrint, 
    preloadedCustomerProfile, 
    initialWarrantyConfig
  );

  if (!selectedRequest) return null;

  const isExchange = selectedRequest.type === 'EXCHANGE_APPROVAL' || selectedRequest.originalType === 'EXCHANGE_APPROVAL' || !!selectedRequest.payload?.isSwapSku;
  const isReturn = selectedRequest.type === 'RETURN_APPROVAL' || selectedRequest.originalType === 'RETURN_APPROVAL' || selectedRequest.payload?.actionType === 'คืนสินค้า';

  const headerIconBg = isExchange
    ? 'bg-sky-500/20 text-sky-300 border border-sky-400/30'
    : isReturn
      ? 'bg-purple-500/20 text-purple-300 border border-purple-400/30'
      : 'bg-orange-500/20 text-orange-300 border border-orange-400/30';

  const modalTitle = isExchange
    ? 'รายละเอียดการเปลี่ยนสินค้า (EXC)'
    : isReturn
      ? 'รายละเอียดการคืนสินค้า (RTN)'
      : 'รายละเอียดการเคลมสินค้า (CLM)';

  const refId = selectedRequest.payload?.exchangeId || selectedRequest.payload?.claimId || selectedRequest.payload?.returnId || '-';

  // Dynamic In-App Documentation Guide
  let guideConfig = {
    title: 'คู่มือ: เคลมซ่อม & เปลี่ยนสินค้าตัวใหม่ (Standard Claim)',
    description: 'ระบบเคลมสินค้าเดิมที่ชำรุดเสียหาย โดยรับของเสียเข้าคลังและเบิกสินค้าตัวใหม่จ่ายให้ลูกค้า',
    howTo: [
      "1. ผู้จัดการกด 'อนุมัติคำร้อง' (Approve) ➡️ ระบบจะเปลี่ยนสถานะเป็น 'รอรับของ' (เลขพัสดุรับเข้าจะบันทึกไว้ให้หน้าร้าน)",
      "2. เมื่อพัสดุมาถึง หน้าร้านกด 'รับสินค้าเรียบร้อย' (Mark Arrived) ➡️ สต๊อกของเสียเดิมจะเพิ่มเข้าคลังชำรุด (+1 defect) และสถานะเปลี่ยนเป็น 'กำลังตรวจสอบ'",
      "3. เมื่อช่างตรวจสอบเสร็จ กด 'เสร็จสิ้นกระบวนการ' (Complete) ➡️ ระบบจะตัดสต๊อกสินค้าตัวใหม่จ่ายให้ลูกค้า (-1 stock) พร้อมบันทึกเลขพัสดุส่งกลับ (ถ้ามี หรือรับหน้าร้าน)"
    ],
    tips: [
      '📥 เลขพัสดุรับเข้า (Inbound): คือเลขพัสดุที่ลูกค้าส่งสินค้ากลับมาที่ร้าน ให้ใส่ในขั้นตอนที่ 1 หรือ 2 (หรือเว้นว่างหากส่งหน้าร้าน)',
      '📤 เลขพัสดุส่งออก (Outbound): คือเลขที่ส่งสินค้าตัวใหม่กลับไปให้ลูกค้า ให้ใส่ตอนปิดงานขั้นตอนที่ 3 (เว้นว่างได้ถ้าลูกค้ารับที่หน้าร้าน)'
    ],
    expectedResult: 'ของเสียเดิมจะถูกเก็บนับในคลังชำรุด (defectQuantity) และสินค้าตัวใหม่จะถูกตัดสต๊อกขายปกติ (stockQuantity) อย่างแม่นยำ'
  };

  if (isExchange) {
    guideConfig = {
      title: 'คู่มือ: เปลี่ยนสินค้า / สลับรุ่น (Product Exchange)',
      description: 'ระบบช่วยสลับสินค้าเป็นรุ่นอื่น พร้อมคิดราคาของใหม่และคืนเงินของเก่าเข้า Wallet อัตโนมัติ',
      howTo: [
        '1. ตรวจสอบรายละเอียดและเงื่อนไขการเปลี่ยนสินค้าที่แสดงผลบนหน้าจอ',
        "2. ผู้จัดการกด 'อนุมัติคำร้อง' (Approve) ➡️ ตรวจสอบส่วนต่างและบันทึกการชำระเงิน ➡️ หน้าร้านกด 'รับสินค้าเรียบร้อย' (Mark Arrived)",
        "3. กด 'เสร็จสิ้นกระบวนการ' (Complete) ➡️ เลือกว่าของเดิมสภาพดีหรือเสีย ➡️ ระบบจะคืนเงินตัวเดิมเข้า Wallet, หักเงินค่าตัวใหม่จาก Wallet, ตัดสต๊อกตัวใหม่ออก และสร้างบิลใบเสร็จการขายใหม่อัตโนมัติ"
      ],
      tips: [
        'กรณีของแถมไม่ตรงกัน แนะนำให้ระบุค่าปรับ (Penalty) เพื่อหักเงินคืนหากลูกค้าไม่ได้ส่งของแถมเดิมกลับมา',
        'ระบบจะออกบิลขายใหม่อัตโนมัติ เพื่อให้ลูกค้ามีเลขบิลสำหรับรับประกันสินค้าตัวใหม่ต่อเนื่อง'
      ],
      expectedResult: 'เงินค่าสินค้าเดิมจะคืนเข้า Wallet และถูกหักชำระสำหรับสินค้าตัวใหม่ พร้อมเปิดบิลขายใหม่และตัดสต๊อกตัวใหม่อัตโนมัติ'
    };
  } else if (isReturn) {
    guideConfig = {
      title: 'คู่มือ: คืนสินค้า & คืนเงิน (Return & Refund)',
      description: 'ระบบรับคืนสินค้าจากลูกค้า พร้อมโอนเงินคืนเข้ากระเป๋า Wallet และเลือกสภาพสินค้าเข้าคลัง',
      howTo: [
        "1. ผู้จัดการกด 'อนุมัติคำร้อง' (Approve) เพื่อเปลี่ยนเป็นสถานะ 'รอรับของ'",
        "2. เมื่อพัสดุมาถึง หน้าร้านกด 'รับสินค้าเรียบร้อย' (Mark Arrived)",
        "3. กด 'เสร็จสิ้นกระบวนการ' (Complete) ➡️ เลือกสภาพสินค้า (ของดีจะเพิ่มเข้าสต๊อกขายปกติ / ของเสียจะเข้าคลังชำรุด) ➡️ ระบบจะโอนเงินคืนเข้า Wallet ของลูกค้าอัตโนมัติ"
      ],
      tips: [
        "หากสินค้าสภาพปกติขายต่อได้ ให้เลือก '🟢 สินค้าดี' เพื่อเพิ่มยอดสต๊อกขายปกติ (+1 stockQuantity) และย้ายออกจากคลังชำรุด",
        "หากสินค้าเสียหาย ให้เลือก '🔴 สินค้าเสีย' ระบบจะไม่เพิ่มสต๊อกขาย แต่จะคงไว้ในคลังชำรุด"
      ],
      expectedResult: 'ลูกค้าจะได้รับเงินคืนเข้ากระเป๋า Wallet ทันที และสต๊อกสินค้าจะถูกแยกประเภทเข้าคลังขายหรือคลังชำรุดตามสภาพจริง'
    };
  }

  return (
    <div className={`fixed inset-0 z-100 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4 transition-opacity duration-200 ${isClosing ? 'opacity-0' : 'opacity-100'}`}>
      <div className={`bg-[#f1f5f9] dark:bg-slate-900 w-full max-w-4xl rounded-[18px] shadow-[0_24px_60px_-15px_rgba(15,23,42,0.45)] overflow-hidden flex flex-col max-h-[90vh] transition-transform duration-200 ${isClosing ? 'scale-95 translate-y-4' : 'scale-100 translate-y-0'}`}>
        
        {/* Obsidian Modal Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-[#0f172a] via-[#16213a] to-[#1d2b4f] text-white flex justify-between items-center shrink-0 relative">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className={`w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0 ${headerIconBg}`}>
              {isExchange ? <ArrowLeftRight className="w-5 h-5"/> : isReturn ? <Undo2 className="w-5 h-5"/> : <Wrench className="w-5 h-5"/>}
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-white tracking-tight truncate">
                {modalTitle}
              </h2>
              <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                <span className="text-[11px] font-mono font-semibold text-slate-200 bg-white/10 px-2 py-0.5 rounded-full">
                  Ref: {refId}
                </span>
                {getStatusDisplay(selectedRequest)}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button 
              type="button"
              onClick={handlePrint} 
              className="p-2.5 bg-white/10 hover:bg-white/20 text-slate-100 rounded-[10px] transition-colors cursor-pointer"
              title="พิมพ์เอกสาร"
            >
              <Printer className="w-4 h-4" />
            </button>
            <button 
              type="button"
              onClick={handleClose} 
              className="p-2.5 bg-white/10 hover:bg-rose-500/80 text-slate-100 rounded-[10px] transition-colors cursor-pointer"
              title="ปิดหน้าต่าง"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto custom-scrollbar flex-1 relative space-y-4">
          <ClaimStepper 
            status={selectedRequest.status} 
            isCancel={selectedRequest.type?.startsWith('CANCEL_')} 
            type={selectedRequest.type}
            isSwapSku={!!selectedRequest.payload?.isSwapSku}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 relative z-10">
            <CustomerInfo 
              selectedRequest={selectedRequest}
              copiedText={copiedText}
              handleQuickCopy={handleQuickCopy}
              preloadedProfile={customerProfile}
            />
            <ProductInfo 
              selectedRequest={selectedRequest}
              isManager={isManager}
              trackingNo={trackingNo}
              setTrackingNo={setTrackingNo}
              copiedText={copiedText}
              handleQuickCopy={handleQuickCopy}
              freebieReturned={freebieReturned}
              setFreebieReturned={setFreebieReturned}
              freebiePenaltyAmount={freebiePenaltyAmount}
              setFreebiePenaltyAmount={setFreebiePenaltyAmount}
              warrantyConfig={warrantyConfig}
            />
          </div>
          
          <ImageGallery images={selectedRequest.payload?.images || []} />
          
          {/* GuidePanel In-App Documentation */}
          <div className="mt-6 border-t border-dh-border pt-4">
            <GuidePanel 
              title={guideConfig.title}
              description={guideConfig.description}
              howTo={guideConfig.howTo}
              tips={guideConfig.tips}
              expectedResult={guideConfig.expectedResult}
            />
          </div>
        </div>

        {/* Modal Footer */}
        <ModalFooter 
          selectedRequest={selectedRequest}
          isManager={isManager}
          isProcessing={isProcessing}
          handleRequestCancel={onAskCancel}
          handleApprove={onAskApprove}
          handleMarkArrived={onAskMarkArrived}
          handleComplete={onAskComplete}
          handleReject={onAskReject}
          setSelectedRequest={handleClose}
        />

      </div>

      {/* Approve Modal with Price Difference Payment & Drive Slip */}
      <ApproveModal
        isOpen={isApproveModalOpen}
        onClose={() => setIsApproveModalOpen(false)}
        onConfirm={handleConfirmApprove}
        selectedRequest={selectedRequest}
        customerProfile={customerProfile}
        initialTrackingNo={trackingNo}
      />
      
      {/* Completion & Prompt Dialog */}
      <PremiumDialog {...dialogConfig} />
    </div>
  );
}
