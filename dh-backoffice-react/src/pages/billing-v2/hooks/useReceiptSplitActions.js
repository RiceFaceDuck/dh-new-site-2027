import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { printA5Element } from '../../../components/billing/pos/ReceiptTemplate';
import { billingStatusTransaction } from '../../../firebase/billingStatusTransaction';
import { billingDeleteService } from '../../../firebase/billingDeleteService';
import { slipStorageService } from '../../../firebase/slipStorageService';
import { extractTrackingNumber } from 'dh-shared/src/utils/shippingTrackingUtils';
import { useAuth } from '../../../contexts/AuthContext';
import { resolveStaffNickname, snipA5ElementToClipboard } from '../utils/billingV2Formatters';

export function useReceiptSplitActions({
  selectedOrder,
  orderId,
  docId,
  paperHostRef,
  compactReceiptRef,
  onClose,
  onOrderMutated,
  onTrackingUpdated,
  onCloseMoreMenu
}) {
  const { user, profile, isManagerOrOwner } = useAuth();
  const userUid = user?.uid || '';
  const hasManagerAccess = typeof isManagerOrOwner === 'function' ? isManagerOrOwner() : false;
  const currentStaffNickname = resolveStaffNickname(profile, user);

  const [isSnipping, setIsSnipping] = useState(false);
  const [snippedDone, setSnippedDone] = useState(false);
  const [isActionBusy, setIsActionBusy] = useState(false);
  const [isSavingTracking, setIsSavingTracking] = useState(false);
  const [isUploadingTrackingImage, setIsUploadingTrackingImage] = useState(false);
  const snipTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (snipTimerRef.current) clearTimeout(snipTimerRef.current);
    };
  }, []);

  const resetSnipState = useCallback(() => {
    if (snipTimerRef.current) {
      clearTimeout(snipTimerRef.current);
      snipTimerRef.current = null;
    }
    setSnippedDone(false);
  }, []);

  const handleSelectPrintMode = useCallback(
    (mode) => {
      const sheetsEl = paperHostRef.current?.querySelector('#bv2-split-printable-receipt');
      if (!sheetsEl) {
        toast.error('ไม่พบเทมเพลตบิล A5 สำหรับสั่งพิมพ์');
        return;
      }
      const modeLabel =
        mode === 'color' ? 'สี' : mode === 'copy' ? 'สำเนา' : 'ทั้งสี และ สำเนา';
      printA5Element(sheetsEl, orderId, mode);
      toast.success(`เปิดหน้าต่างพิมพ์บิล A5 (${orderId}) · ${modeLabel}`);
    },
    [orderId, paperHostRef]
  );

  const handleSnipA5 = useCallback(async () => {
    const targetEl =
      compactReceiptRef?.current || paperHostRef.current?.querySelector('.receipt-page-container');
    if (!targetEl) {
      toast.error('ไม่พบแผ่นบิลสำหรับสนิปภาพ');
      return;
    }
    setIsSnipping(true);
    try {
      const result = await snipA5ElementToClipboard(
        targetEl,
        `${orderId || 'receipt'}-compact.png`
      );
      setSnippedDone(true);
      if (result.mode === 'clipboard') {
        toast.success(`สนิปภาพบิลแบบย่อ ${orderId} ลง Clipboard แล้ว — กด Ctrl+V ส่งในแชตได้เลย`);
      } else {
        toast.success(`บันทึกภาพบิลแบบย่อ ${orderId}-compact.png ลงเครื่องเรียบร้อย`);
      }
      if (snipTimerRef.current) clearTimeout(snipTimerRef.current);
      snipTimerRef.current = setTimeout(() => {
        snipTimerRef.current = null;
        setSnippedDone(false);
      }, 2400);
    } catch (err) {
      console.error('[BillingV2] Snip error:', err);
      toast.error(`สนิปภาพบิลไม่สำเร็จ: ${err.message || 'เกิดข้อผิดพลาด'}`);
    } finally {
      setIsSnipping(false);
    }
  }, [compactReceiptRef, orderId, paperHostRef]);

  const handleClaimWebOrder = useCallback(async () => {
    if (!docId || !userUid) return;
    setIsActionBusy(true);
    try {
      const res = await billingStatusTransaction.assignStaffHandler(
        docId,
        userUid,
        currentStaffNickname
      );
      if (res?.assigned) {
        toast.success(`รับเรื่องออเดอร์ออนไลน์ ${orderId} โดย "${currentStaffNickname}" แล้ว`);
        onOrderMutated?.();
      } else if (res?.staffNickname) {
        toast(`ออเดอร์นี้มีผู้รับเรื่องแล้วโดย "${res.staffNickname}"`, { icon: 'ℹ️' });
      }
    } catch (err) {
      console.error('[BillingV2] Claim web order error:', err);
      toast.error(`รับเรื่องออเดอร์ไม่สำเร็จ: ${err?.message || 'กรุณาลองใหม่อีกครั้ง'}`);
    } finally {
      setIsActionBusy(false);
    }
  }, [currentStaffNickname, docId, onOrderMutated, orderId, userUid]);

  const handleVoidOrder = useCallback(async () => {
    onCloseMoreMenu?.();
    const hasDeductedStock = Boolean(selectedOrder?.isStockDeducted);
    const confirmMsg = hasDeductedStock
      ? `ยืนยันยกเลิกบิล ${orderId} (Void) และคืนสต็อกสินค้าใช่หรือไม่?`
      : `ยืนยันยกเลิกบิล ${orderId} (Void) ใช่หรือไม่?`;
    if (!window.confirm(confirmMsg)) return;
    setIsActionBusy(true);
    try {
      await billingStatusTransaction.updateOrderStatus(
        docId,
        'cancelled',
        selectedOrder?.orderStatus || selectedOrder?.status,
        userUid || 'system'
      );
      toast.success(
        hasDeductedStock
          ? `ยกเลิกบิล ${orderId} (Void) และคืนสต็อกเรียบร้อย`
          : `ยกเลิกบิล ${orderId} (Void) เรียบร้อย`
      );
      onOrderMutated?.();
    } catch (err) {
      console.error('[BillingV2] Void order error:', err);
      toast.error(`ยกเลิกบิลไม่สำเร็จ: ${err?.message || 'กรุณาลองใหม่อีกครั้ง'}`);
    } finally {
      setIsActionBusy(false);
    }
  }, [docId, onCloseMoreMenu, onOrderMutated, orderId, selectedOrder, userUid]);

  const handleDeleteDraft = useCallback(async () => {
    onCloseMoreMenu?.();
    if (!hasManagerAccess) {
      toast.error('เฉพาะผู้จัดการหรือแอดมินเท่านั้นที่สามารถลบบิลร่างได้');
      return;
    }
    if (!window.confirm(`ยืนยันลบบิลร่าง ${orderId} ถาวรใช่หรือไม่? การลบไม่สามารถกู้คืนได้`)) return;
    setIsActionBusy(true);
    try {
      await billingDeleteService.deleteOrderPermanently(docId, userUid || 'system');
      toast.success(`ลบบิลร่าง ${orderId} เรียบร้อย`);
      onClose?.();
      onOrderMutated?.();
    } catch (err) {
      console.error('[BillingV2] Delete draft error:', err);
      toast.error(`ลบบิลร่างไม่สำเร็จ: ${err?.message || 'กรุณาลองใหม่อีกครั้ง'}`);
    } finally {
      setIsActionBusy(false);
    }
  }, [docId, hasManagerAccess, onClose, onCloseMoreMenu, onOrderMutated, orderId, userUid]);

  const handleSaveTracking = useCallback(
    async (rawTracking) => {
      if (!docId || isSavingTracking) return false;
      const cleanTracking = String(rawTracking || '').trim();
      setIsSavingTracking(true);
      try {
        await billingStatusTransaction.updateOrderTrackingNumber(
          docId,
          cleanTracking,
          selectedOrder,
          userUid || 'system',
          currentStaffNickname
        );
        onTrackingUpdated?.({
          ...selectedOrder,
          id: docId,
          trackingNumber: cleanTracking
        });
        toast.success(
          cleanTracking
            ? `บันทึกเลขพัสดุ ${cleanTracking} เรียบร้อย`
            : 'ล้างเลขพัสดุเรียบร้อย'
        );
        return true;
      } catch (err) {
        console.error('[BillingV2] Save tracking error:', err);
        return false;
      } finally {
        setIsSavingTracking(false);
      }
    },
    [currentStaffNickname, docId, isSavingTracking, onTrackingUpdated, selectedOrder, userUid]
  );

  const handleUploadTrackingImage = useCallback(
    async (file, scannedTracking = '') => {
      if (!docId || !file || isUploadingTrackingImage) return null;
      setIsUploadingTrackingImage(true);
      try {
        const uploadedUrl = await slipStorageService.uploadSlip(file, orderId || docId);
        const existingTracking = extractTrackingNumber(selectedOrder);
        const cleanScanned = String(scannedTracking || '').trim();
        const nextTracking = cleanScanned || existingTracking;

        await billingStatusTransaction.updateOrderTrackingNumber(
          docId,
          nextTracking,
          selectedOrder,
          userUid || 'system',
          currentStaffNickname,
          uploadedUrl
        );

        onTrackingUpdated?.({
          ...selectedOrder,
          id: docId,
          trackingNumber: nextTracking,
          trackingImageUrl: uploadedUrl
        });

        toast.success(
          cleanScanned
            ? `อัปโหลดภาพพัสดุและเติมเลข ${cleanScanned} เรียบร้อย`
            : 'อัปโหลดภาพใบปะหน้าพัสดุเรียบร้อย'
        );
        return uploadedUrl;
      } catch (err) {
        console.error('[BillingV2] Upload tracking image error:', err);
        toast.error(`อัปโหลดภาพพัสดุไม่สำเร็จ: ${err?.message || 'เกิดข้อผิดพลาด'}`);
        return null;
      } finally {
        setIsUploadingTrackingImage(false);
      }
    },
    [currentStaffNickname, docId, isUploadingTrackingImage, onTrackingUpdated, orderId, selectedOrder, userUid]
  );

  const handleRemoveTrackingImage = useCallback(async () => {
    if (!docId || isUploadingTrackingImage) return false;
    const oldUrl = selectedOrder?.trackingImageUrl || '';
    setIsUploadingTrackingImage(true);
    try {
      const existingTracking = extractTrackingNumber(selectedOrder);
      await billingStatusTransaction.updateOrderTrackingNumber(
        docId,
        existingTracking,
        selectedOrder,
        userUid || 'system',
        currentStaffNickname,
        ''
      );
      if (oldUrl) {
        slipStorageService.deleteSlipByUrlOrPath(oldUrl).catch(() => {});
      }
      onTrackingUpdated?.({
        ...selectedOrder,
        id: docId,
        trackingImageUrl: ''
      });
      toast.success('ลบรูปภาพพัสดุเรียบร้อย');
      return true;
    } catch (err) {
      console.error('[BillingV2] Remove tracking image error:', err);
      toast.error('ลบรูปภาพพัสดุไม่สำเร็จ');
      return false;
    } finally {
      setIsUploadingTrackingImage(false);
    }
  }, [currentStaffNickname, docId, isUploadingTrackingImage, onTrackingUpdated, selectedOrder, userUid]);

  const handleSaveOverlayNotes = useCallback(
    async (overlayNotes) => {
      if (!docId) return false;
      try {
        const savedNotes = await billingStatusTransaction.updateOrderOverlayNotes(
          docId,
          overlayNotes,
          selectedOrder,
          userUid || 'system',
          currentStaffNickname
        );
        onTrackingUpdated?.({
          ...selectedOrder,
          id: docId,
          receiptOverlayNotes: savedNotes
        });
        toast.success(
          savedNotes.length > 0
            ? `บันทึกโน๊ตติดบิล (${savedNotes.length} ข้อความ) เรียบร้อย`
            : 'ล้างโน๊ตติดบิลเรียบร้อย'
        );
        return true;
      } catch (err) {
        console.error('[BillingV2] Save overlay notes error:', err);
        return false;
      }
    },
    [currentStaffNickname, docId, onTrackingUpdated, selectedOrder, userUid]
  );

  return {
    hasManagerAccess,
    currentStaffNickname,
    isSnipping,
    snippedDone,
    isActionBusy,
    isSavingTracking,
    isUploadingTrackingImage,
    resetSnipState,
    handleSelectPrintMode,
    handleSnipA5,
    handleClaimWebOrder,
    handleVoidOrder,
    handleDeleteDraft,
    handleSaveTracking,
    handleUploadTrackingImage,
    handleRemoveTrackingImage,
    handleSaveOverlayNotes
  };
}
