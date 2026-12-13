import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db } from './config';
import { getCollectionPath } from 'dh-shared/src/firebase/pathUtils';

/**
 * 📦 Store Profile Submit Service (SRP)
 * Handles the complex logic of saving a Store Profile, formatting URLs, 
 * updating ads to PENDING, and syncing data relationships.
 */
export const storeProfileSubmitService = {

  saveStoreProfile: async (appId, user, storeData, businessCardAd) => {
    try {
      console.log("Executing storeProfileSubmitService... (Forced HMR invalidation)");
      const finalStoreData = { ...storeData };
      
      // 1. Format & Sanitize URLs (กันค่าว่างหรือขีด '-' กลายเป็น https://-)
      const urlFields = ['messengerUrl', 'lineUrl', 'youtubeUrl', 'tiktokUrl', 'shopeeUrl', 'lazadaUrl', 'websiteUrl'];
      const junkValues = new Set(['-', '--', '---', 'ไม่มี', 'none', 'n/a', 'null', 'undefined', 'http://', 'https://']);
      urlFields.forEach(field => {
        const raw = typeof finalStoreData[field] === 'string' ? finalStoreData[field].trim() : '';
        if (!raw || junkValues.has(raw.toLowerCase())) {
          finalStoreData[field] = '';
          return;
        }
        if (!/^https?:\/\//i.test(raw)) {
          finalStoreData[field] = 'https://' + raw.replace(/^\/+/, '');
        } else {
          finalStoreData[field] = raw;
        }
      });

      // 📍 ซิงก์ลิงก์ Google Maps: หากใช้ Smart Link ให้เก็บลิงก์แชร์จริงไว้, หากใช้ GPS/พิกัดตรง ให้ซิงก์เป็น ?q=lat,lng
      const rawPreview = finalStoreData.mapPlacePreview;
      const isSmartLink = rawPreview && rawPreview.source === 'smart_link' && (rawPreview.shareUrl || rawPreview.resolvedUrl);
      const cleanMapPreview = isSmartLink
        ? {
            shareUrl: String(rawPreview.shareUrl || ''),
            resolvedUrl: String(rawPreview.resolvedUrl || ''),
            placeName: String(rawPreview.placeName || ''),
            placeAddress: String(rawPreview.placeAddress || ''),
            previewImage: String(rawPreview.previewImage || ''),
            source: 'smart_link',
            updatedAt: Number(rawPreview.updatedAt || Date.now())
          }
        : null;

      finalStoreData.mapPlacePreview = cleanMapPreview;

      const lat = Number(finalStoreData.latitude);
      const lng = Number(finalStoreData.longitude);
      if (isSmartLink) {
        finalStoreData.googleMapLink = cleanMapPreview.shareUrl || cleanMapPreview.resolvedUrl;
      } else if (!isNaN(lat) && !isNaN(lng) && lat !== 0 && lng !== 0) {
        finalStoreData.googleMapLink = `https://www.google.com/maps?q=${lat},${lng}`;
      }

      const batch = writeBatch(db); 

      // 2. บันทึกข้อมูลร้านลงระบบ Profile หลัก
      const storeRef = doc(db, getCollectionPath('users'), user.uid, 'storeProfile', 'main');
      batch.set(storeRef, { ...finalStoreData, updatedAt: serverTimestamp() }, { merge: true });

      // Refs สำหรับการอัปเดตสถานะและแผนที่
      const activePartnerRef = doc(db, getCollectionPath('ActivePartners'), user.uid);
      const adId = `AD-CARD-${user.uid}`;
      const adRef = doc(db, getCollectionPath('partner_ads'), adId);
      const taskId = `TODO-${adId}`;

      // 🎯 Fail-Safe: ตรวจสอบการเปิดรับงาน
      // หากผู้ใช้เปิดรับงาน หรือมีพิกัด GPS พร้อมใช้งาน ให้ถือว่าต้องการส่งตรวจเพื่อแสดงผลบนนามบัตร/แผนที่
      const hasCoordinates = Boolean(finalStoreData.latitude && finalStoreData.longitude);
      const shouldSubmitAdApproval = Boolean(finalStoreData.isSupportActive || (businessCardAd && businessCardAd.status !== 'INACTIVE') || hasCoordinates);

      if (shouldSubmitAdApproval) {
        if (!hasCoordinates) {
           throw new Error("กรุณากดปุ่ม 'ดึงพิกัดปัจจุบัน' ก่อนเปิดรับการสนับสนุน");
        }

        // 🌟 THE FIX [Data Relationship]: Remove from radar immediately on update.
        // It must be approved by Manager before appearing on the map again.
        batch.delete(activePartnerRef);

        // 🆔 ระบุ Customer ID / Account ID เพื่อความแม่นยำในการเชื่อมโยงข้อมูล
        const customerAccountId = user.accountId || user.customerCode || (user.uid ? user.uid.substring(0, 8).toUpperCase() : '');

        const adPayload = {
           id: adId,
           type: 'BUSINESS_CARD',
           ownerId: user.uid,
           accountId: customerAccountId,
           customerId: customerAccountId,
           title: finalStoreData.storeName,
           description: finalStoreData.description || finalStoreData.services || '',
           imageUrl: finalStoreData.storeImage || '/logo.png',
           targetUrl: finalStoreData.websiteUrl || finalStoreData.messengerUrl || finalStoreData.lineUrl || finalStoreData.googleMapLink || '#',
           messengerUrl: finalStoreData.messengerUrl || '',
           lineUrl: finalStoreData.lineUrl || '',
           phone: finalStoreData.phone || '',
           partnerName: finalStoreData.storeName,
           // Data needed for ActivePartners sync later when approved
           services: finalStoreData.services || '',
           richDescription: finalStoreData.richDescription || '',
           galleryImages: finalStoreData.galleryImages || [],
           youtubeUrl: finalStoreData.youtubeUrl || '',
           tiktokUrl: finalStoreData.tiktokUrl || '',
           shopeeUrl: finalStoreData.shopeeUrl || '',
           lazadaUrl: finalStoreData.lazadaUrl || '',
           websiteUrl: finalStoreData.websiteUrl || '',
           address: finalStoreData.address || '',
           landmarks: finalStoreData.landmarks || '',
           openHours: finalStoreData.openHours || '',
           googleMapLink: finalStoreData.googleMapLink || '',
           mapPlacePreview: cleanMapPreview,
           latitude: Number(finalStoreData.latitude), 
           longitude: Number(finalStoreData.longitude), 
           status: 'pending', 
           isActive: false, // ปิดการแสดงผลจนกว่าจะอนุมัติ
           creditLimit: -1, 
           createdAt: businessCardAd?.createdAt || serverTimestamp(),
           updatedAt: serverTimestamp()
        };

        if (!businessCardAd) {
           adPayload.stats = { views: 0, clicks: 0 };
        }

        const todoPayload = {
          taskId: taskId,
          type: 'AD_APPROVAL',
          taskType: 'AD_APPROVAL',
          status: 'pending',
          priority: 'High',
          title: `ตรวจสอบนามบัตร: ${finalStoreData.storeName}`,
          description: `พาร์ทเนอร์อัปเดตข้อมูลและขอเปิดใช้นามบัตรโฆษณา`,
          targetSkuId: adId,
          partnerId: user.uid,
          customerId: customerAccountId,
          accountId: customerAccountId,
          customerName: finalStoreData.storeName,
          adDetails: adPayload,
          adPayload: adPayload,
          requestedAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          createdBy: user.uid
        };

        batch.set(adRef, adPayload, { merge: true });
        batch.set(doc(db, getCollectionPath('todos'), taskId), todoPayload, { merge: true });

      } else {
        // หากปิดการรับลูกค้า
        batch.delete(activePartnerRef);
        batch.set(adRef, { status: 'INACTIVE', isActive: false, updatedAt: serverTimestamp() }, { merge: true });
        batch.delete(doc(db, getCollectionPath('todos'), taskId));
      }

      await batch.commit();
      
      // ล้างแคชเพื่อให้ระบบโหลดใหม่ (ใช้ localStorage เพื่อให้มีผลทุกแท็บ)
      localStorage.removeItem(`active_partners_cache_v6_${appId}`);
      localStorage.removeItem(`active_partners_cache_v5_${appId}`);
      localStorage.removeItem(`active_partners_cache_v3_${appId}`);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('dh:partners_cache_invalidated'));
      }
      
      return finalStoreData;
    } catch (error) {
      console.error("🔥 Error in storeProfileSubmitService:", error);
      throw error;
    }
  }
};
