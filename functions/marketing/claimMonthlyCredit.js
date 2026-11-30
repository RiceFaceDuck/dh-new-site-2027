/**
 * 🎁 Monthly Free Credit Claim (Cloud Functions v2 Callable — asia-southeast1)
 * - Resets automatically at 00:00 on the 1st of every month (Asia/Bangkok, UTC+7) with ZERO Cron/Scheduler jobs.
 * - Anti-Abuse: Requires authenticated user + approved partner store (storeProfile/main + approved BUSINESS_CARD ad).
 * - Atomic Transaction + Deterministic Idempotency (`MONTHLY_CLAIM_{uid}_{YYYY-MM}`) prevents double-claims.
 * - Accounting Parity: Checks `systemPoolMax`, updates `users.creditPoints` (NOT `totalAccumulatedPoints`),
 *   syncs `settings/credit_config.ledger.totalAllocated`, `ActivePartners/{uid}.points`, logs `credit_transactions`,
 *   and auto-restores `OUT_OF_CREDIT` business card ads (never touches user-paused ads).
 */

const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { initializeApp, getApps } = require("firebase-admin/app");

if (getApps().length === 0) {
  initializeApp();
}

const REGION = "asia-southeast1";
const ELIGIBLE_CARD_STATUSES = new Set(["ACTIVE", "APPROVED", "PAUSED", "OUT_OF_CREDIT"]);

const round2 = (num) => Math.round((Number(num) || 0) * 100) / 100;

/**
 * Returns canonical Bangkok (UTC+7) month key `YYYY-MM` based on server clock.
 */
function getBangkokMonthKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit"
  }).formatToParts(date);

  const year = parts.find((p) => p.type === "year")?.value;
  const month = parts.find((p) => p.type === "month")?.value;
  return `${year}-${month}`;
}

/**
 * Unwraps nested settings/credit_config document cleanly.
 */
function resolveMonthlyClaimConfig(settingsData) {
  const inner = settingsData?.config && typeof settingsData.config === "object" ? settingsData.config : {};
  const enabledRaw = inner.monthlyClaimEnabled ?? settingsData?.monthlyClaimEnabled;
  const enabled = enabledRaw === undefined ? true : Boolean(enabledRaw);
  const amountRaw = inner.monthlyClaimAmount ?? settingsData?.monthlyClaimAmount ?? 35;
  const amount = round2(Number(amountRaw));
  return { enabled, amount };
}

exports.claimMonthlyCredit = onCall(
  { region: REGION, cors: true, maxInstances: 10 },
  async (request) => {
    if (!request.auth?.uid) {
      throw new HttpsError("unauthenticated", "กรุณาเข้าสู่ระบบก่อนรับสิทธิ์เครดิตฟรีประจำเดือน");
    }

    const uid = request.auth.uid;
    const db = getFirestore();
    const monthKey = getBangkokMonthKey(new Date());

    // 1. Pre-check Partner Store Eligibility (Anti-Abuse Guard)
    const storeProfileRef = db.doc(`users/${uid}/storeProfile/main`);
    const cardAdsQuery = db
      .collection("partner_ads")
      .where("ownerId", "==", uid)
      .where("type", "==", "BUSINESS_CARD")
      .limit(3);

    const [storeProfileSnap, cardAdsSnap] = await Promise.all([
      storeProfileRef.get(),
      cardAdsQuery.get()
    ]);

    if (!storeProfileSnap.exists) {
      throw new HttpsError(
        "failed-precondition",
        "สิทธิ์นี้สงวนไว้สำหรับร้านค้าพาร์ทเนอร์ที่ลงทะเบียนและผ่านการอนุมัติแล้วเท่านั้น"
      );
    }

    const eligibleCardDoc = cardAdsSnap.docs.find((d) =>
      ELIGIBLE_CARD_STATUSES.has(String(d.data()?.status || "").toUpperCase())
    );

    if (!eligibleCardDoc) {
      throw new HttpsError(
        "failed-precondition",
        "กรุณารอให้ร้านค้าพาร์ทเนอร์ของคุณผ่านการอนุมัติก่อน จึงจะสามารถรับเครดิตฟรีประจำเดือนได้"
      );
    }

    const storeData = storeProfileSnap.data() || {};
    const userRef = db.doc(`users/${uid}`);
    const settingsRef = db.doc("settings/credit_config");
    const activePartnerRef = db.doc(`ActivePartners/${uid}`);
    const txId = `MONTHLY_CLAIM_${uid}_${monthKey}`;
    const txRef = db.doc(`credit_transactions/${txId}`);
    const cardAdRef = eligibleCardDoc.ref;

    // 2. Atomic Transaction: Verify Config, Idempotency, Pool Ceiling, Credit, Ledger, & Auto-Restore
    const result = await db.runTransaction(async (transaction) => {
      const [userSnap, settingsSnap, activePartnerSnap, txSnap, liveCardSnap] = await Promise.all([
        transaction.get(userRef),
        transaction.get(settingsRef),
        transaction.get(activePartnerRef),
        transaction.get(txRef),
        transaction.get(cardAdRef)
      ]);

      if (!userSnap.exists) {
        throw new HttpsError("not-found", "ไม่พบบัญชีผู้ใช้งานในระบบ");
      }

      const settingsData = settingsSnap.exists ? settingsSnap.data() : {};
      const { enabled, amount } = resolveMonthlyClaimConfig(settingsData);

      if (!enabled || amount <= 0) {
        throw new HttpsError("failed-precondition", "ระบบปิดการรับเครดิตฟรีประจำเดือนชั่วคราว");
      }

      const userData = userSnap.data() || {};
      if (txSnap.exists || userData.lastMonthlyCreditClaimMonth === monthKey) {
        throw new HttpsError(
          "already-exists",
          "คุณได้รับเครดิตฟรีประจำเดือนนี้ไปแล้ว รอบใหม่จะเปิดวันที่ 1 เวลา 00:00 น."
        );
      }

      const ledger = settingsData?.ledger || {
        systemPoolMax: 10000000,
        totalAllocated: 0,
        status: "SECURE"
      };
      const systemPoolMax = Number(ledger.systemPoolMax || 10000000);
      const currentAllocated = Number(ledger.totalAllocated || 0);
      const remainingPool = round2(systemPoolMax - currentAllocated);

      if (remainingPool < amount) {
        throw new HttpsError(
          "resource-exhausted",
          "งบกองกลางเครดิตไม่เพียงพอในขณะนี้ กรุณาติดต่อผู้ดูแลระบบ"
        );
      }

      const currentCredit = round2(userData.creditPoints || 0);
      const newBalance = round2(currentCredit + amount);
      const newTotalAllocated = round2(currentAllocated + amount);

      // Update user creditPoints ONLY (intentionally do NOT add to totalAccumulatedPoints to prevent free tier farming)
      transaction.update(userRef, {
        creditPoints: newBalance,
        lastMonthlyCreditClaimMonth: monthKey,
        lastMonthlyCreditClaimAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp()
      });

      // Sync master ledger 1:1 parity
      transaction.set(
        settingsRef,
        {
          ledger: {
            ...ledger,
            totalAllocated: newTotalAllocated,
            lastAuditTime: FieldValue.serverTimestamp()
          },
          updatedAt: FieldValue.serverTimestamp()
        },
        { merge: true }
      );

      // Auto-Restore OUT_OF_CREDIT business card ad (never touch user-paused ads)
      let restoredAd = false;
      const liveCardData = liveCardSnap.exists ? liveCardSnap.data() : null;
      const cardStatusUpper = String(liveCardData?.status || "").toUpperCase();

      if (liveCardData && cardStatusUpper === "OUT_OF_CREDIT") {
        restoredAd = true;
        transaction.update(cardAdRef, {
          status: "active",
          isActive: true,
          updatedAt: FieldValue.serverTimestamp()
        });

        transaction.set(
          activePartnerRef,
          {
            partnerId: uid,
            storeName: storeData.storeName || liveCardData.title || userData.displayName || "DH Partner",
            services: storeData.services || "",
            phone: storeData.phone || userData.phoneNumber || "",
            latitude: Number(storeData.latitude || 0),
            longitude: Number(storeData.longitude || 0),
            storeImage: storeData.storeImage || liveCardData.imageUrl || "",
            viewCount: Number(storeData.viewCount || activePartnerSnap.data()?.viewCount || 0),
            points: newBalance,
            isActive: true,
            updatedAt: FieldValue.serverTimestamp()
          },
          { merge: true }
        );
      } else if (activePartnerSnap.exists) {
        transaction.set(
          activePartnerRef,
          {
            points: newBalance,
            updatedAt: FieldValue.serverTimestamp()
          },
          { merge: true }
        );
      }

      // Immutable Credit Transaction Audit Trail
      transaction.set(txRef, {
        transactionId: txId,
        uid,
        partnerName: storeData.storeName || userData.displayName || "DH Partner",
        type: "add",
        amount,
        balanceAfter: newBalance,
        referenceId: `MONTHLY_${monthKey}`,
        note: `รับเครดิตโฆษณาฟรีประจำเดือน (${monthKey})`,
        recordedBy: "SYSTEM_MONTHLY_CLAIM",
        timestamp: FieldValue.serverTimestamp()
      });

      return {
        success: true,
        monthKey,
        claimedAmount: amount,
        newBalance,
        restoredAd,
        transactionId: txId
      };
    });

    return result;
  }
);
