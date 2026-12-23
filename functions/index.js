const { initializeApp, getApps } = require('firebase-admin/app');
if (getApps().length === 0) {
  initializeApp();
}

const verifySlipOcr = require('./slips/verifySlipOcr');
// Note: purgeOldSlips Cron retired in favor of GCS Bucket Lifecycle Rule (365-day auto-delete on prefix `slips/`).
// Retiring this schedule frees 1 Cloud Scheduler slot (bringing total from 3/3 down to 2/3 within the Always Free tier).
const nightlyChunkGuard = require('./inventory/nightlyChunkGuard');
const walletFunctions = require('./inventory/walletFunctions');
const ga4AdSync = require('./marketing/ga4AdSyncCron');
// Note: partnerVisibilitySync (Firestore onDocumentWritten) excluded because Firestore asia-southeast3 blocks document triggers.
// Credit/visibility parity is handled directly by recordAdTelemetry, ga4AdSyncCron, claimMonthlyCredit, and syncMyPartnerBundle.
const recordAdTelemetry = require('./marketing/recordAdTelemetry');
const activateAdWithPrepaidQuota = require('./marketing/activateAdWithPrepaidQuota');
const claimMonthlyCredit = require('./marketing/claimMonthlyCredit');
const syncMyPartnerBundle = require('./marketing/syncMyPartnerBundle');
const resolveGoogleMapLink = require('./marketing/resolveGoogleMapLink');
const seoHandlers = require('./seo/seoHandlers');
const userClaimsTrigger = require('./auth/userClaimsTrigger');

module.exports = {
  ...verifySlipOcr,
  ...nightlyChunkGuard,
  ...walletFunctions,
  ...ga4AdSync,
  ...recordAdTelemetry,
  ...activateAdWithPrepaidQuota,
  ...claimMonthlyCredit,
  ...syncMyPartnerBundle,
  ...resolveGoogleMapLink,
  ...seoHandlers,
  syncUserClaims: userClaimsTrigger.syncUserClaims
};
