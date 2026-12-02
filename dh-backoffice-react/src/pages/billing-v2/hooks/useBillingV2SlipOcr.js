import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { slipStorageService } from '../../../firebase/slipStorageService';
import { sanitizeNum } from '../utils/billingV2Calculations';
import { OCR_SUPPORTED_BANK_CODES } from '../utils/billingV2Formatters';

const AUTO_SLIP_OCR_PREF_KEY = 'dh_bv2_auto_slip_ocr_v1';

const extractOrderSlipPath = (order) =>
  slipStorageService.extractSlipStoragePath(
    order?.slipStoragePath ||
      order?.paymentSlipUrl ||
      order?.slipUrl ||
      order?.slipImage ||
      null
  );

export function useBillingV2SlipOcr({ draft, remainingToPay, editingOrder, updateDraft }) {
  const [isUploadingSlip, setIsUploadingSlip] = useState(false);
  const [isVerifyingOcr, setIsVerifyingOcr] = useState(false);
  const [autoSlipOcr, setAutoSlipOcr] = useState(() => {
    try {
      return localStorage.getItem(AUTO_SLIP_OCR_PREF_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const isMountedRef = useRef(true);
  const initialSlipPathRef = useRef(extractOrderSlipPath(editingOrder));
  const sessionUploadedSlipsRef = useRef(new Set());

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const resetSlipTracking = useCallback((order) => {
    initialSlipPathRef.current = order ? extractOrderSlipPath(order) : null;
    sessionUploadedSlipsRef.current.clear();
  }, []);

  const toggleAutoSlipOcr = useCallback((nextVal) => {
    setAutoSlipOcr((prev) => {
      const resolved = typeof nextVal === 'boolean' ? nextVal : !prev;
      try {
        localStorage.setItem(AUTO_SLIP_OCR_PREF_KEY, String(resolved));
      } catch {
        // Ignore storage errors
      }
      return resolved;
    });
  }, []);

  // R25: On-demand Slip OCR Verification
  const handleVerifySlipOcr = useCallback(
    async (explicitSlipUrl = null, explicitOrderId = null, explicitFile = null) => {
      const targetUrl = explicitSlipUrl || draft.slipUrl || draft.slipImage;
      if (!targetUrl || typeof slipStorageService.verifySlipOcr !== 'function') return false;

      setIsVerifyingOcr(true);
      try {
        const orderIdForSlip =
          explicitOrderId || draft.orderId || `DH-TEMP-${Math.floor(1000 + Math.random() * 9000)}`;
        const ocrRes = await slipStorageService.verifySlipOcr(
          targetUrl,
          orderIdForSlip,
          sanitizeNum(remainingToPay),
          explicitFile
        );
        if (!isMountedRef.current) return false;

        if (ocrRes?.success && !ocrRes?.requiresManualVerification && ocrRes?.ocrData) {
          const ocrData = ocrRes.ocrData;
          const patch = {
            slipVerificationStatus: 'verified',
            ocrResult: ocrData
          };
          if (ocrData.transactionRef && ocrData.transactionRef !== 'n/a') {
            patch.transactionRef = ocrData.transactionRef;
          }
          if (ocrData.bankAccount && OCR_SUPPORTED_BANK_CODES.has(ocrData.bankAccount)) {
            patch.bankAccount = ocrData.bankAccount;
            patch.paymentMethod = 'Transfer';
          }
          updateDraft(patch);
          if (ocrRes.isDuplicate && ocrRes.warning) {
            toast.error(ocrRes.warning, { duration: 6000 });
          } else {
            toast.success(
              `ตรวจยอด OCR สำเร็จ (฿${Number(ocrData?.amount || remainingToPay).toLocaleString('th-TH', {
                minimumFractionDigits: 2
              })})`
            );
          }
          return true;
        }

        toast(ocrRes?.message || 'ไม่สามารถอ่านข้อมูลสลิปอัตโนมัติได้ กรุณาตรวจสอบยอดด้วยตนเอง', {
          icon: 'ℹ️'
        });
        return false;
      } catch (ocrErr) {
        console.warn('[BillingV2] OCR warning:', ocrErr);
        if (isMountedRef.current) {
          toast.error('ตรวจยอด OCR ไม่สำเร็จ กรุณาตรวจสอบสลิปด้วยตนเอง');
        }
        return false;
      } finally {
        if (isMountedRef.current) {
          setIsVerifyingOcr(false);
        }
      }
    },
    [remainingToPay, draft.orderId, draft.slipImage, draft.slipUrl, updateDraft]
  );

  // R25: Slip Upload via centralized slipStorageService
  const handleSlipUpload = useCallback(
    async (file) => {
      if (!file) return;
      setIsUploadingSlip(true);
      try {
        const orderIdForSlip =
          draft.orderId || `DH-TEMP-${Math.floor(1000 + Math.random() * 9000)}`;
        const uploadedUrl = await slipStorageService.uploadSlip(file, orderIdForSlip);

        const storagePath =
          slipStorageService.extractSlipStoragePath(uploadedUrl) || `slips/${orderIdForSlip}`;
        // If user already closed the form before upload finished, clean up orphan file immediately
        if (!isMountedRef.current) {
          if (storagePath && storagePath.startsWith('slips/') && storagePath !== `slips/${orderIdForSlip}`) {
            slipStorageService.deleteSlipByUrlOrPath(storagePath).catch(() => {});
          }
          return;
        }
        if (storagePath && storagePath.startsWith('slips/') && storagePath !== `slips/${orderIdForSlip}`) {
          sessionUploadedSlipsRef.current.add(storagePath);
        }

        updateDraft({
          slipImage: uploadedUrl,
          slipUrl: uploadedUrl,
          slipStoragePath: storagePath,
          slipVerificationStatus: 'unverified',
          ocrResult: null
        });

        if (autoSlipOcr) {
          await handleVerifySlipOcr(uploadedUrl, orderIdForSlip, file);
        } else {
          toast.success('แนบสลิปโอนเงินเรียบร้อย (กดปุ่ม "ตรวจยอด OCR" หากต้องการให้ระบบอ่านยอด)');
        }
      } catch (err) {
        console.error('[BillingV2] Slip upload error:', err);
        if (isMountedRef.current) {
          toast.error(`อัปโหลดสลิปไม่สำเร็จ: ${err.message || 'เกิดข้อผิดพลาด'}`);
        }
      } finally {
        if (isMountedRef.current) {
          setIsUploadingSlip(false);
        }
      }
    },
    [autoSlipOcr, draft.orderId, handleVerifySlipOcr, updateDraft]
  );

  const cleanupUnsavedSlipsOnExit = useCallback(() => {
    const unsavedPaths = Array.from(sessionUploadedSlipsRef.current);
    sessionUploadedSlipsRef.current.clear();
    unsavedPaths.forEach((p) => {
      if (p && p !== initialSlipPathRef.current) {
        slipStorageService.deleteSlipByUrlOrPath(p).catch(() => {});
      }
    });
  }, []);

  const cleanupReplacedSlipsAfterCommit = useCallback((orderPayload) => {
    const activeFinalSlipPath = slipStorageService.extractSlipStoragePath(
      orderPayload?.slipStoragePath || orderPayload?.slipUrl || orderPayload?.paymentSlipUrl || null
    );
    const pathsToDelete = new Set();
    if (initialSlipPathRef.current && initialSlipPathRef.current !== activeFinalSlipPath) {
      pathsToDelete.add(initialSlipPathRef.current);
    }
    sessionUploadedSlipsRef.current.forEach((p) => {
      if (p && p !== activeFinalSlipPath) {
        pathsToDelete.add(p);
      }
    });
    initialSlipPathRef.current = activeFinalSlipPath;
    sessionUploadedSlipsRef.current.clear();
    pathsToDelete.forEach((p) => {
      slipStorageService.deleteSlipByUrlOrPath(p).catch(() => {});
    });
  }, []);

  return {
    isUploadingSlip,
    isVerifyingOcr,
    autoSlipOcr,
    toggleAutoSlipOcr,
    handleSlipUpload,
    handleVerifySlipOcr,
    resetSlipTracking,
    cleanupUnsavedSlipsOnExit,
    cleanupReplacedSlipsAfterCommit
  };
}
