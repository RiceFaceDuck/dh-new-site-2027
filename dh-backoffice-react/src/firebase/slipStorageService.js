import app, { storage, auth } from './config';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { compressImageWithCanvas } from 'dh-shared/src/utils/imageProcessingUtils.js';

const functions = typeof window !== 'undefined' ? getFunctions(app, 'asia-southeast1') : null;

const AppLogger = {
  info: (tag, msg, ...args) => console.log(`[${tag}] ${msg}`, ...args),
  warn: (tag, msg, ...args) => console.warn(`[${tag}] ${msg}`, ...args),
  error: (tag, msg, ...args) => console.error(`[${tag}] ${msg}`, ...args),
};

/**
 * 🧾 SlipStorageService: Dedicated Payment Slip Service
 * Single Responsibility Principle (SRP): Handles slip compression, Firebase Storage upload,
 * safe storage deletion, and OCR verification (GAS Backup removed — 100% Firebase Storage).
 */
export const slipStorageService = {
  /**
   * แปลง Firebase Storage URL หรือ Storage Path ให้เป็น Path ภายใต้ `slips/`
   * คืนค่า null หากเป็นลิงก์ภายนอก (เช่น Google Drive เก่า) หรือ path ที่ไม่อยู่ใต้ `slips/`
   * @param {string|null|undefined} urlOrPath
   * @returns {string|null}
   */
  extractSlipStoragePath: (urlOrPath) => {
    if (!urlOrPath || typeof urlOrPath !== 'string') return null;
    const raw = urlOrPath.trim();
    if (!raw) return null;

    if (raw.startsWith('slips/')) {
      return raw.split('?')[0];
    }

    if (raw.includes('firebasestorage.googleapis.com') || raw.includes('firebasestorage.app')) {
      const match = raw.match(/\/o\/([^?]+)/);
      if (match && match[1]) {
        try {
          const decoded = decodeURIComponent(match[1]);
          return decoded.startsWith('slips/') ? decoded : null;
        } catch {
          return null;
        }
      }
    }

    return null;
  },

  /**
   * 🗑️ ลบไฟล์สลิปออกจาก Firebase Storage แบบปลอดภัย (Best-Effort)
   * ข้ามลิงก์ Google Drive เก่าและไม่โยน Error หากไฟล์ถูกลบไปแล้ว
   * @param {string|null|undefined} urlOrPath
   * @returns {Promise<boolean>}
   */
  deleteSlipByUrlOrPath: async (urlOrPath) => {
    const storagePath = slipStorageService.extractSlipStoragePath(urlOrPath);
    if (!storagePath) return false;

    try {
      const fileRef = ref(storage, storagePath);
      await deleteObject(fileRef);
      AppLogger.info('slipStorageService', `Deleted slip from Firebase Storage: ${storagePath}`);
      return true;
    } catch (err) {
      if (err?.code === 'storage/object-not-found') {
        return false;
      }
      AppLogger.warn('slipStorageService', `Safe delete skipped for ${storagePath}:`, err?.message || err);
      return false;
    }
  },

  /**
   * Upload payment slip to Firebase Storage
   * @param {File|Blob} file 
   * @param {string} orderId 
   * @param {function} onProgress (optional progress callback)
   * @returns {Promise<string>} slipUrl
   */
  uploadSlip: async (file, orderId = 'UNASSIGNED', onProgress = null) => {
    if (!file) throw new Error("กรุณาเลือกไฟล์สลิปโอนเงิน");

    try {
      if (typeof onProgress === 'function') onProgress(15, 'กำลังบีบอัดรูปภาพสลิป...');

      // 1. บีบอัดภาพด้วย Canvas (720x1100px Max, Quality 0.62 WebP ~25-50KB ชัดพออ่านยอดเงินและ OCR ได้)
      const compressedFile = await compressImageWithCanvas(file, {
        maxWidth: 720,
        maxHeight: 1100,
        quality: 0.62,
        fileType: 'image/webp'
      });

      if (typeof onProgress === 'function') onProgress(45, 'กำลังอัปโหลดเข้า Firebase Storage...');

      // 2. สร้าง Path โฟลเดอร์: slips/{orderId}/{timestamp}_{rand}.webp
      const timestamp = Date.now();
      const rand = Math.floor(Math.random() * 10000);
      const safeOrderId = String(orderId || 'UNASSIGNED').replace(/[\/\\#\?]/g, '_');
      const contentType = compressedFile.type || 'image/webp';
      const ext = contentType === 'image/webp' ? 'webp' : 'jpg';
      const storagePath = `slips/${safeOrderId}/${timestamp}_${rand}.${ext}`;
      const storageRef = ref(storage, storagePath);

      const metadata = {
        contentType,
        cacheControl: 'public, max-age=31536000, immutable',
        customMetadata: {
          uploadedBy: auth.currentUser?.uid || 'anonymous',
          orderId: safeOrderId,
          uploadedAt: new Date().toISOString()
        }
      };

      // 3. อัปโหลดขึ้น Firebase Storage
      const snapshot = await uploadBytes(storageRef, compressedFile, metadata);
      const slipUrl = await getDownloadURL(snapshot.ref);

      if (typeof onProgress === 'function') onProgress(100, 'อัปโหลดสำเร็จ!');
      return slipUrl;
    } catch (primaryError) {
      AppLogger.error('slipStorageService', 'Firebase Storage Slip Upload failed', primaryError);
      throw primaryError;
    }
  },

  /**
   * 🖼️ Preprocess slip image into high-contrast black & white for Tesseract OCR
   * @param {HTMLImageElement} img 
   * @param {object} cropBox { x, y, width, height }
   * @returns {string} dataUrl
   */
  preprocessCanvas: (img, cropBox = null) => {
    const canvas = document.createElement('canvas');
    const sx = cropBox ? cropBox.x * img.width : 0;
    const sy = cropBox ? cropBox.y * img.height : 0;
    const sw = cropBox ? cropBox.width * img.width : img.width;
    const sh = cropBox ? cropBox.height * img.height : img.height;

    // Scale up 1.5x for sharper character recognition
    canvas.width = Math.floor(sw * 1.5);
    canvas.height = Math.floor(sh * 1.5);

    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

    // Binarization: Boost contrast to isolate text from background graphics/clothes
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      // Grayscale luminance
      const gray = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
      // High-contrast adaptive cutoff (dark text -> 0, bright/color background -> 255)
      const val = gray < 130 ? 0 : 255;
      d[i] = val;
      d[i + 1] = val;
      d[i + 2] = val;
    }
    ctx.putImageData(imgData, 0, 0);
    return canvas.toDataURL('image/png');
  },

  /**
   * 🤖 High-Accuracy In-Browser OCR (Tesseract.js with Multi-Pass Regional Scanning)
   * Reads Thai + English characters directly from slip image
   * @param {File|Blob} file
   * @returns {Promise<object|null>}
   */
  runClientTesseractOcr: async (file) => {
    try {
      const tesseractPkg = 'tesseract.js';
      const { createWorker } = await import(/* @vite-ignore */ tesseractPkg);
      const worker = await createWorker('tha+eng');

      // Load image into DOM for high-precision Canvas operations
      const img = await new Promise((resolve, reject) => {
        const image = new Image();
        const reader = new FileReader();
        reader.onload = (e) => {
          image.onload = () => resolve(image);
          image.onerror = reject;
          image.src = e.target.result;
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      // Pass 1: Full Slip Scan (High Contrast)
      const fullProcessedUrl = slipStorageService.preprocessCanvas(img);
      const fullRet = await worker.recognize(fullProcessedUrl);
      let combinedText = (fullRet?.data?.text || '') + '\n';

      // Pass 2: Focused Upper Crop specifically for Sender Name (Top 10% to 38% height)
      const senderCropUrl = slipStorageService.preprocessCanvas(img, {
        x: 0.15,
        y: 0.12,
        width: 0.70,
        height: 0.26
      });
      const senderRet = await worker.recognize(senderCropUrl);
      if (senderRet?.data?.text) {
        combinedText += '\n[SENDER_SECTION]\n' + senderRet.data.text + '\n';
      }

      await worker.terminate();

      if (combinedText.trim()) {
        return { rawTextPreview: combinedText.substring(0, 300) };
      }
      return null;
    } catch (err) {
      console.warn("Tesseract OCR multi-pass warning:", err);
      return null;
    }
  },

  /**
   * Verify slip via Client Tesseract OCR + Cloud Functions Vision OCR
   * @param {string} slipUrl 
   * @param {string} orderId 
   * @param {number} expectedAmount 
   * @param {File|Blob} [file] (optional original file for instant client-side OCR)
   * @returns {Promise<object>}
   */
  verifySlipOcr: async (slipUrl, orderId = 'UNASSIGNED', expectedAmount = 0, file = null) => {
    // 1. เรียก Cloud Function Vision OCR (region asia-southeast1) โดยตรงเพื่อความแม่นยำและตรวจสลิปซ้ำ
    try {
      if (!functions) throw new Error("Firebase Functions not initialized");
      let res;
      try {
        const verifyFn = httpsCallable(functions, 'slips-verifySlipOcr');
        res = await verifyFn({ slipUrl, orderId, expectedAmount });
      } catch (callErr) {
        const fallbackFn = httpsCallable(functions, 'verifySlipOcr');
        res = await fallbackFn({ slipUrl, orderId, expectedAmount });
      }
      if (res.data?.success && res.data?.ocrData) {
        return { ...res.data, requiresManualVerification: false };
      }
    } catch (error) {
      AppLogger.warn('slipStorageService', 'Cloud Functions verifySlipOcr error, using manual verification fallback', error);
    }

    // 2. Fallback: หากเชื่อมต่อล้มเหลว ให้บังคับเป็นสถานะไม่ผ่าน (success: false) และไม่ทับบัญชีธนาคารของพนักงาน
    return {
      success: false,
      message: 'ไม่สามารถตรวจสอบสลิปอัตโนมัติได้ กรุณาตรวจสอบยอดและเลขที่รายการด้วยตนเอง',
      ocrData: null,
      isDuplicate: false,
      requiresManualVerification: true,
      source: 'FALLBACK_UNVERIFIED'
    };
  }
};

