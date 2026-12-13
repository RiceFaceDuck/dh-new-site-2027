/**
 * 🛰️ Sync My Partner Bundle (Cloud Functions v2 Callable — asia-southeast1)
 * Keeps `catalogs/active_partners_bundle` in sync immediately when a partner
 * pauses or resumes their BUSINESS_CARD ad from the storefront profile.
 * (Replaces Firestore document triggers blocked in asia-southeast3.)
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

exports.syncMyPartnerBundle = onCall(
  { region: REGION, cors: true, maxInstances: 10 },
  async (request) => {
    if (!request.auth?.uid) {
      throw new HttpsError("unauthenticated", "กรุณาเข้าสู่ระบบก่อนดำเนินการ");
    }

    const uid = request.auth.uid;
    const db = getFirestore();

    const [apSnap, userSnap] = await Promise.all([
      db.collection("ActivePartners").doc(uid).get(),
      db.collection("users").doc(uid).get()
    ]);

    const apData = apSnap.exists ? apSnap.data() : null;
    const userData = userSnap.exists ? userSnap.data() : null;
    const credit = Number(userData?.creditPoints || 0) || 0;

    const shouldShow =
      Boolean(apData) &&
      apData.isActive !== false &&
      Boolean(apData.storeName || apData.partnerName) &&
      credit > 0;

    const item = shouldShow ? toBundleItem(uid, apData, credit) : null;
    const bundleRef = db.collection("catalogs").doc("active_partners_bundle");

    await db.runTransaction(async (tx) => {
      const snap = await tx.get(bundleRef);
      if (!snap.exists) return;
      const items = Array.isArray(snap.data().items) ? snap.data().items : [];
      const others = items.filter((i) => (i.id || i.partnerId) !== uid);
      const existed = others.length !== items.length;
      if (!item && !existed) return;
      const nextItems = item ? [item, ...others].slice(0, BUNDLE_LIMIT) : others;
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

    return {
      success: true,
      action: item ? "upserted" : "removed",
      uid
    };
  }
);
