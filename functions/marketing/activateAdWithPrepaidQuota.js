/**
 * 📦 Activate Ad With Prepaid Quota (Cloud Functions v2 Callable — asia-southeast1)
 * หักแต้มล่วงหน้าเพื่อเปิดใช้งานโฆษณาและเติมโควต้า remainingViews อย่างปลอดภัยฝั่งเซิร์ฟเวอร์
 * แทนการเขียน settings/credit_config และ ActivePartners ตรงจากหน้าบ้าน (ซึ่งติด firestore.rules)
 */

const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { initializeApp, getApps } = require("firebase-admin/app");

if (getApps().length === 0) {
  initializeApp();
}

const REGION = "asia-southeast1";
const BUNDLE_LIMIT = 100;

const toBundleItem = (id, p, credit) => ({
  id,
  partnerId: p.partnerId || id,
  storeName: p.storeName || p.partnerName || "ร้านช่างพาร์ทเนอร์",
  partnerName: p.partnerName || p.storeName || "ร้านช่างพาร์ทเนอร์",
  services: p.services || "",
  phone: p.phone || "",
  messengerUrl: p.messengerUrl || "",
  lineUrl: p.lineUrl || "",
  googleMapLink: p.googleMapLink || p.googleMapsUrl || "",
  latitude: Number(p.latitude || 0),
  longitude: Number(p.longitude || 0),
  storeImage: p.storeImage || p.imageUrl || p.photoURL || "",
  imageUrl: p.imageUrl || p.storeImage || p.photoURL || "",
  address: p.address || "",
  landmarks: p.landmarks || "",
  openHours: p.openHours || "",
  points: Number(credit || 0),
  viewsCount: Number(p.viewCount || p.viewsCount || p.visitCount || 0),
  mapPlacePreview: p.mapPlacePreview
    ? {
        shareUrl: p.mapPlacePreview.shareUrl || "",
        resolvedUrl: p.mapPlacePreview.resolvedUrl || "",
        placeName: p.mapPlacePreview.placeName || "",
        placeAddress: p.mapPlacePreview.placeAddress || "",
        previewImage: p.mapPlacePreview.previewImage || "",
        source: p.mapPlacePreview.source || "smart_link"
      }
    : null,
  isVerified: p.isVerified === true,
  isActive: true
});

exports.activateAdWithPrepaidQuota = onCall(
  { region: REGION, cors: true, maxInstances: 10 },
  async (request) => {
    if (!request.auth?.uid) {
      throw new HttpsError("unauthenticated", "กรุณาเข้าสู่ระบบก่อนดำเนินการ");
    }

    const uid = request.auth.uid;
    const { adId, adType } = request.data || {};
    if (!adId || typeof adId !== "string") {
      throw new HttpsError("invalid-argument", "ไม่พบรหัสป้ายโฆษณา (adId)");
    }

    const db = getFirestore();
    let resultPayload = null;
    let shouldSyncBusinessCard = false;
    let latestActivePartnerData = null;
    let latestCreditPoints = 0;

    await db.runTransaction(async (transaction) => {
      const userRef = db.collection("users").doc(uid);
      const primaryAdRef = db.collection("partner_ads").doc(adId);
      const settingsRef = db.collection("settings").doc("credit_config");
      const storeProfileRef = db.collection("users").doc(uid).collection("storeProfile").doc("main");

      const [userSnap, adSnap, settingsSnap, storeProfileSnap] = await Promise.all([
        transaction.get(userRef),
        transaction.get(primaryAdRef),
        transaction.get(settingsRef),
        transaction.get(storeProfileRef)
      ]);

      if (!userSnap.exists) {
        throw new HttpsError("not-found", "ไม่พบบัญชีผู้ใช้งาน");
      }

      let targetAdRef = primaryAdRef;
      let actualAdData = adSnap.exists ? adSnap.data() : null;

      if (!actualAdData) {
        const skuRef = db.collection("user_sku_ads").doc(adId);
        const skuSnap = await transaction.get(skuRef);
        if (skuSnap.exists) {
          targetAdRef = skuRef;
          actualAdData = skuSnap.data();
        }
      }

      if (!actualAdData) {
        throw new HttpsError("not-found", "ไม่พบข้อมูลป้ายโฆษณา");
      }

      if (actualAdData.ownerId && actualAdData.ownerId !== uid) {
        throw new HttpsError("permission-denied", "คุณไม่มีสิทธิ์จัดการป้ายโฆษณานี้");
      }

      const userData = userSnap.data() || {};
      const currentPoints = Number(userData.creditPoints || 0);
      const sData = settingsSnap.exists ? settingsSnap.data() : {};
      const config = sData.config || sData.creditConfig || sData || {};
      const pricingCost = Number(config.adImpressionCost ?? 15);
      const pricingCount = Number(config.adImpressionCount ?? 100);
      const currentRemaining = Number(actualAdData.remainingViews || 0);
      const resolvedAdType = actualAdData.type || adType || "BUSINESS_CARD";

      let newPoints = currentPoints;
      let deducted = 0;
      let nextRemaining = currentRemaining;
      let resumed = false;

      if (currentRemaining > 0) {
        resumed = true;
        transaction.update(targetAdRef, {
          status: "active",
          isActive: true,
          updatedAt: FieldValue.serverTimestamp()
        });
      } else {
        const safeCost = Math.round(pricingCost * 100) / 100;
        if (currentPoints < safeCost) {
          throw new HttpsError(
            "failed-precondition",
            `เครดิตของคุณไม่เพียงพอ (มี ${currentPoints} Pts) ต้องใช้ ${safeCost} Pts ในการเปิดใช้งาน`
          );
        }

        const ledger = sData.ledger || { systemPoolMax: 10000000, totalAllocated: 0, status: "SECURE" };
        const currentAllocated = Number(ledger.totalAllocated || 0);
        newPoints = Math.max(0, Math.round((currentPoints - safeCost) * 100) / 100);
        const newAllocated = Math.max(0, Math.round((currentAllocated - safeCost) * 100) / 100);
        const nextSpent = Math.round((Number(actualAdData.spentBudget || 0) + safeCost) * 100) / 100;
        deducted = safeCost;
        nextRemaining = pricingCount;

        transaction.update(userRef, {
          creditPoints: newPoints,
          updatedAt: FieldValue.serverTimestamp()
        });

        if (settingsSnap.exists) {
          transaction.update(settingsRef, {
            "ledger.totalAllocated": newAllocated,
            updatedAt: FieldValue.serverTimestamp()
          });
        }

        const txId = `AD_QUOTA_${adId}_${Date.now()}`;
        const txRef = db.collection("credit_transactions").doc(txId);
        const partnerName = userData.storeName || userData.displayName || userData.name || "";
        transaction.set(txRef, {
          id: txId,
          transactionId: txId,
          uid,
          partnerId: uid,
          partnerName,
          type: "deduct",
          category: "ads",
          module: "prepaid_ad_quota",
          amount: safeCost,
          balanceAfter: newPoints,
          note: `ซื้อโควต้าแสดงผลโฆษณา ${pricingCount} ครั้ง (${safeCost} Pts)`,
          adId,
          adType: resolvedAdType,
          quotaViews: pricingCount,
          timestamp: FieldValue.serverTimestamp(),
          createdAt: FieldValue.serverTimestamp()
        });

        transaction.update(targetAdRef, {
          status: "active",
          isActive: true,
          quotaViews: pricingCount,
          remainingViews: pricingCount,
          activePackageCost: safeCost,
          spentBudget: nextSpent,
          isQuotaExhausted: false,
          autoRollover: true,
          updatedAt: FieldValue.serverTimestamp()
        });
      }

      if (resolvedAdType === "BUSINESS_CARD") {
        const storeData = storeProfileSnap.exists ? (storeProfileSnap.data() || {}) : {};
        const storeName =
          storeData.storeName ||
          actualAdData.title ||
          actualAdData.partnerName ||
          userData.storeName ||
          userData.displayName ||
          "ช่างซ่อมคอมพิวเตอร์";

        latestActivePartnerData = {
          partnerId: uid,
          storeName,
          partnerName: storeName,
          services: storeData.services || actualAdData.description || userData.services || "บริการซ่อมคอมพิวเตอร์",
          phone: storeData.phone || actualAdData.phone || userData.phone || "",
          messengerUrl: storeData.messengerUrl || "",
          lineUrl: storeData.lineUrl || "",
          googleMapLink: storeData.googleMapLink || storeData.googleMapsUrl || "",
          latitude: Number(storeData.latitude ?? actualAdData.latitude ?? userData.latitude ?? 0),
          longitude: Number(storeData.longitude ?? actualAdData.longitude ?? userData.longitude ?? 0),
          storeImage: storeData.storeImage || actualAdData.imageUrl || userData.storeImage || "",
          address: storeData.address || "",
          landmarks: storeData.landmarks || "",
          openHours: storeData.openHours || "",
          mapPlacePreview: storeData.mapPlacePreview || null,
          isVerified: storeData.isVerified === true,
          points: newPoints,
          isActive: true,
          updatedAt: FieldValue.serverTimestamp()
        };

        const activePartnerRef = db.collection("ActivePartners").doc(uid);
        transaction.set(activePartnerRef, latestActivePartnerData, { merge: true });
        shouldSyncBusinessCard = true;
        latestCreditPoints = newPoints;
      }

      resultPayload = {
        success: true,
        deducted,
        remainingViews: nextRemaining,
        resumed
      };
    });

    // ซิงค์ catalogs/active_partners_bundle ทันทีสำหรับนามบัตรช่าง (Non-blocking)
    if (shouldSyncBusinessCard && latestActivePartnerData) {
      try {
        const bundleRef = db.collection("catalogs").doc("active_partners_bundle");
        const item = toBundleItem(uid, latestActivePartnerData, latestCreditPoints);
        await db.runTransaction(async (tx) => {
          const snap = await tx.get(bundleRef);
          if (!snap.exists) return;
          const items = Array.isArray(snap.data().items) ? snap.data().items : [];
          const others = items.filter((i) => (i.id || i.partnerId) !== uid);
          const nextItems = [item, ...others].slice(0, BUNDLE_LIMIT);
          tx.set(
            bundleRef,
            {
              items: nextItems,
              bundledCount: nextItems.length,
              totalActivePartners: nextItems.length,
              updatedAt: FieldValue.serverTimestamp()
            },
            { merge: true }
          );
        });
      } catch (bundleErr) {
        console.warn("⚠️ [activateAdWithPrepaidQuota] Bundle sync warning:", bundleErr?.message || bundleErr);
      }
    }

    return resultPayload;
  }
);
