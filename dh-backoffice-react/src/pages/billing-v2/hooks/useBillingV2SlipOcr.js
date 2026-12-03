import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { slipStorageService } from '../../../firebase/slipStorageService';
import { sanitizeNum } from '../utils/billingV2Calculations';
import { OCR_SUPPORTED_BANK_CODES } from '../utils/billingV2Formatters';
import { MAX_BILLING_SLIPS, normalizeOrderSlips } from '../utils/billingV2DraftMapper';

const AUTO_SLIP_OCR_PREF_KEY = 'dh_bv2_auto_slip_ocr_v1';

const extractOrderSlipPaths = (order) => {
  const paths = new Set();
  const slips = normalizeOrderSlips(order);
  slips.forEach((s) => {
    const p = slipStorageService.extractSlipStoragePath(s.storagePath || s.url || null);
    if (p) paths.add(p);
  });
  const legacyPath = slipStorageService.extractSlipStoragePath(
    order?.slipStoragePath || order?.paymentSlipUrl || order?.slipUrl || order?.slipImage || null
  );
  if (legacyPath) paths.add(legacyPath);
  return paths;
};

async function computeFileSha256(file) {
  try {
    if (typeof window !== 'undefined' && window.crypto?.subtle && typeof file.arrayBuffer === 'function') {
      const buf = await file.arrayBuffer();
      const digest = await window.crypto.subtle.digest('SHA-256', buf);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback below
  }
  return `fallback:${file.size || 0}:${file.type || ''}:${file.name || ''}:${file.lastModified || 0}`;
}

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
  const initialSlipPathsRef = useRef(extractOrderSlipPaths(editingOrder));
  const sessionUploadedSlipsRef = useRef(new Set());
  const inFlightHashesRef = useRef(new Set());

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const resetSlipTracking = useCallback((order) => {
    initialSlipPathsRef.current = order ? extractOrderSlipPaths(order) : new Set();
    sessionUploadedSlipsRef.current.clear();
    inFlightHashesRef.current.clear();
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

  // R25: Multi-Slip Upload with SHA-256 Duplicate Guard (blocks repeated Ctrl+V of the same image)
  const handleSlipUpload = useCallback(
    async (fileInput) => {
      const files = Array.isArray(fileInput)
        ? fileInput.filter(Boolean)
        : fileInput
          ? [fileInput]
          : [];
      if (files.length === 0) return;

      const currentSlips = normalizeOrderSlips(draft);
      const remainingSlots = MAX_BILLING_SLIPS - currentSlips.length;
      if (remainingSlots <= 0) {
        toast.error(`แนบสลิปได้สูงสุด ${MAX_BILLING_SLIPS} ใบต่อบิลค่ะ`);
        return;
      }

      const filesToProcess = files.slice(0, remainingSlots);
      if (files.length > remainingSlots) {
        toast(`แนบได้อีก ${remainingSlots} ใบ (สูงสุด ${MAX_BILLING_SLIPS} ใบต่อบิล)`, { icon: 'ℹ️' });
      }

      const existingHashes = new Set(currentSlips.map((s) => s.hash).filter(Boolean));
      setIsUploadingSlip(true);

      let uploadedCount = 0;
      let lastUploadedSlip = null;
      let lastUploadedFile = null;
      let lastOrderIdForSlip = null;

      try {
        for (const file of filesToProcess) {
          const fileHash = await computeFileSha256(file);
          if (existingHashes.has(fileHash) || inFlightHashesRef.current.has(fileHash)) {
            toast.error('สลิปนี้ถูกแนบไปแล้ว (ป้องกันการแปะ Ctrl+V ซ้ำ)');
            continue;
          }

          inFlightHashesRef.current.add(fileHash);
          try {
            const orderIdForSlip =
              draft.orderId || `DH-TEMP-${Math.floor(1000 + Math.random() * 9000)}`;
            const uploadedUrl = await slipStorageService.uploadSlip(file, orderIdForSlip);
            const storagePath =
              slipStorageService.extractSlipStoragePath(uploadedUrl) || `slips/${orderIdForSlip}`;

            if (!isMountedRef.current) {
              if (storagePath && storagePath.startsWith('slips/') && storagePath !== `slips/${orderIdForSlip}`) {
                slipStorageService.deleteSlipByUrlOrPath(storagePath).catch(() => {});
              }
              return;
            }
            if (storagePath && storagePath.startsWith('slips/') && storagePath !== `slips/${orderIdForSlip}`) {
              sessionUploadedSlipsRef.current.add(storagePath);
            }

            const newSlipEntry = {
              id: `slip_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              url: uploadedUrl,
              storagePath,
              hash: fileHash,
              verificationStatus: 'unverified',
              ocrResult: null
            };
            existingHashes.add(fileHash);
            uploadedCount += 1;
            lastUploadedSlip = newSlipEntry;
            lastUploadedFile = file;
            lastOrderIdForSlip = orderIdForSlip;

            updateDraft((prev) => {
              const prevSlips = normalizeOrderSlips(prev);
              if (prevSlips.some((s) => (s.hash && s.hash === fileHash) || s.url === uploadedUrl)) {
                return prev;
              }
              const nextSlips = [...prevSlips, newSlipEntry].slice(0, MAX_BILLING_SLIPS);
              const primary = nextSlips[0] || null;
              return {
                slips: nextSlips,
                slipImage: primary?.url || null,
                slipUrl: primary?.url || null,
                slipStoragePath: primary?.storagePath || null,
                slipVerificationStatus:
                  prev.slipVerificationStatus === 'verified' ? 'verified' : 'unverified'
              };
            });
          } finally {
            inFlightHashesRef.current.delete(fileHash);
          }
        }

        if (uploadedCount > 0 && lastUploadedSlip) {
          if (autoSlipOcr && uploadedCount === 1) {
            await handleVerifySlipOcr(lastUploadedSlip.url, lastOrderIdForSlip, lastUploadedFile);
          } else {
            toast.success(
              uploadedCount > 1
                ? `แนบสลิปโอนเงินเพิ่ม ${uploadedCount} ใบเรียบร้อย`
                : 'แนบสลิปโอนเงินเรียบร้อย (กดปุ่ม "ตรวจยอด OCR" หากต้องการให้ระบบอ่านยอด)'
            );
          }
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
    [autoSlipOcr, draft, handleVerifySlipOcr, updateDraft]
  );

  const handleRemoveSlip = useCallback(
    (slipIndex) => {
      updateDraft((prev) => {
        const prevSlips = normalizeOrderSlips(prev);
        const nextSlips = prevSlips.filter((_, idx) => idx !== slipIndex);
        const primary = nextSlips[0] || null;
        return {
          slips: nextSlips,
          slipImage: primary?.url || null,
          slipUrl: primary?.url || null,
          slipStoragePath: primary?.storagePath || null,
          slipVerificationStatus: primary ? prev.slipVerificationStatus || 'unverified' : 'none',
          ocrResult: primary ? prev.ocrResult : null
        };
      });
    },
    [updateDraft]
  );

  const cleanupUnsavedSlipsOnExit = useCallback(() => {
    const unsavedPaths = Array.from(sessionUploadedSlipsRef.current);
    sessionUploadedSlipsRef.current.clear();
    unsavedPaths.forEach((p) => {
      if (p && !initialSlipPathsRef.current.has(p)) {
        slipStorageService.deleteSlipByUrlOrPath(p).catch(() => {});
      }
    });
  }, []);

  const cleanupReplacedSlipsAfterCommit = useCallback((orderPayload) => {
    const activeFinalPaths = extractOrderSlipPaths(orderPayload);
    const pathsToDelete = new Set();

    initialSlipPathsRef.current.forEach((p) => {
      if (p && !activeFinalPaths.has(p)) pathsToDelete.add(p);
    });
    sessionUploadedSlipsRef.current.forEach((p) => {
      if (p && !activeFinalPaths.has(p)) pathsToDelete.add(p);
    });

    initialSlipPathsRef.current = activeFinalPaths;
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
    handleRemoveSlip,
    handleVerifySlipOcr,
    resetSlipTracking,
    cleanupUnsavedSlipsOnExit,
    cleanupReplacedSlipsAfterCommit
  };
}
