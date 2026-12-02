import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage, auth } from './config';
import { driveService } from './driveService';
import { compressImageWithCanvas } from 'dh-shared/src/utils/imageProcessingUtils.js';

/**
 * Service สำหรับอัปโหลดรูปภาพร้านค้าและแกลเลอรี่ขึ้น Firebase Storage
 * มี Fallback ไปยัง DriveService หากเกิดข้อผิดพลาด
 */
export const storageService = {
  /**
   * อัปโหลดภาพร้านค้าหรือแกลเลอรี่
   * @param {File|Blob} file - ไฟล์ที่ผ่านการบีบอัดแล้ว
   * @param {string} userId - UID ของเจ้าของร้าน
   * @param {'profile'|'gallery'} folder - โฟลเดอร์ย่อย
   * @returns {Promise<string>} Download URL
   */
  uploadStoreImage: async (file, userId, folder = 'gallery') => {
    if (!file) throw new Error("ไม่พบไฟล์รูปภาพ");
    const uid = userId || auth.currentUser?.uid;
    if (!uid) throw new Error("กรุณาเข้าสู่ระบบก่อนอัปโหลดภาพ");

    try {
      const extension = file.type === 'image/webp' ? 'webp' : (file.name ? file.name.split('.').pop() : 'jpg');
      const safeName = `${folder}_${Date.now()}_${Math.random().toString(36).substring(2, 8)}.${extension}`;
      const path = `stores/${uid}/${folder}/${safeName}`;
      
      const fileRef = ref(storage, path);
      const metadata = {
        contentType: file.type || 'image/webp',
        customMetadata: {
          uploadedBy: uid,
          folder: folder,
          originalName: file.name || safeName
        }
      };

      const snapshot = await uploadBytes(fileRef, file, metadata);
      const downloadUrl = await getDownloadURL(snapshot.ref);
      console.log(`✅ [FirebaseStorage] อัปโหลดภาพสำเร็จ: ${path}`);
      return downloadUrl;
    } catch (storageError) {
      console.warn("⚠️ [FirebaseStorage] Upload failed, falling back to DriveService:", storageError);
      // Fallback สู่ Google Drive เพื่อความต่อเนื่องในการใช้งานของผู้ใช้
      const adType = folder === 'profile' ? 'STORE_PROFILE' : 'STORE_GALLERY';
      return await driveService.uploadAdImage(file, adType);
    }
  },

  /**
   * อัปโหลดภาพรีวิวของลูกค้า
   * @param {File|Blob} file - ไฟล์ที่ผ่านการบีบอัดแล้ว
   * @param {string} userId - UID ของผู้รีวิว
   * @returns {Promise<string>} Download URL
   */
  uploadReviewImage: async (file, userId) => {
    if (!file) throw new Error("ไม่พบไฟล์รูปภาพ");
    const uid = userId || auth.currentUser?.uid;
    if (!uid) throw new Error("กรุณาเข้าสู่ระบบก่อนอัปโหลดภาพ");

    try {
      const extension = file.type === 'image/webp' ? 'webp' : (file.name ? file.name.split('.').pop() : 'jpg');
      const safeName = `review_${Date.now()}_${Math.random().toString(36).substring(2, 8)}.${extension}`;
      const path = `stores/${uid}/reviews/${safeName}`;
      
      const fileRef = ref(storage, path);
      const metadata = {
        contentType: file.type || 'image/webp',
        customMetadata: {
          uploadedBy: uid,
          folder: 'reviews',
          originalName: file.name || safeName
        }
      };

      const snapshot = await uploadBytes(fileRef, file, metadata);
      const downloadUrl = await getDownloadURL(snapshot.ref);
      console.log(`✅ [FirebaseStorage] อัปโหลดภาพรีวิวสำเร็จ: ${path}`);
      return downloadUrl;
    } catch (storageError) {
      console.warn("⚠️ [FirebaseStorage] Upload review image failed, falling back to DriveService:", storageError);
      return await driveService.uploadAdImage(file, 'STORE_REVIEW');
    }
  },

  /**
   * 🧾 อัปโหลดสลิปโอนเงินจากหน้าเว็บหลักเข้า Firebase Storage (ตัด GAS ออก 100%)
   * บีบอัดมาตรฐานเดียวกับหลังบ้าน: WebP 720x1100px Quality 0.62 (~25-50KB)
   * @param {File|Blob} file - ไฟล์รูปภาพสลิปต้นฉบับ
   * @param {string} [userId] - UID ของลูกค้า
   * @param {string} [orderRefId='CHECKOUT'] - รหัสออเดอร์อ้างอิง
   * @returns {Promise<string>} Firebase Storage Download URL
   */
  uploadSlipImage: async (file, userId = null, orderRefId = 'CHECKOUT') => {
    if (!file) throw new Error("กรุณาเลือกไฟล์สลิปโอนเงิน");
    const uid = userId || auth.currentUser?.uid;
    if (!uid) throw new Error("กรุณาเข้าสู่ระบบก่อนอัปโหลดสลิปโอนเงิน");

    const compressedFile = await compressImageWithCanvas(file, {
      maxWidth: 720,
      maxHeight: 1100,
      quality: 0.62,
      fileType: 'image/webp'
    });

    const contentType = compressedFile.type || 'image/webp';
    const ext = contentType === 'image/webp' ? 'webp' : (contentType === 'image/png' ? 'png' : 'jpg');
    const safeOrderRef = String(orderRefId || 'CHECKOUT').replace(/[\/\\#\?\s]/g, '_');
    const rand = Math.floor(Math.random() * 10000);
    const storagePath = `slips/web/${uid}/${safeOrderRef}_${Date.now()}_${rand}.${ext}`;

    const fileRef = ref(storage, storagePath);
    const metadata = {
      contentType,
      cacheControl: 'public, max-age=31536000, immutable',
      customMetadata: {
        uploadedBy: uid,
        orderId: safeOrderRef,
        source: 'storefront',
        uploadedAt: new Date().toISOString()
      }
    };

    const snapshot = await uploadBytes(fileRef, compressedFile, metadata);
    const downloadUrl = await getDownloadURL(snapshot.ref);
    console.log(`✅ [FirebaseStorage] อัปโหลดสลิปสำเร็จ: ${storagePath}`);
    return downloadUrl;
  }
};
