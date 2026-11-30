const { initializeApp, getApps } = require('firebase-admin/app');
if (getApps().length === 0) {
  initializeApp();
}

const verifySlipOcr = require('./slips/verifySlipOcr');
const purgeOldSlips = require('./slips/purgeOldSlips');
const nightlyChunkGuard = require('./inventory/nightlyChunkGuard');
const walletFunctions = require('./inventory/walletFunctions');
const ga4AdSync = require('./marketing/ga4AdSyncCron');
// Note: partnerVisibilitySync (Firestore onDocumentWritten) excluded because Firestore asia-southeast3 blocks document triggers.
// Credit/visibility parity is handled directly by recordAdTelemetry, ga4AdSyncCron, and claimMonthlyCredit.
const recordAdTelemetry = require('./marketing/recordAdTelemetry');
const claimMonthlyCredit = require('./marketing/claimMonthlyCredit');
const userClaimsTrigger = require('./auth/userClaimsTrigger');

module.exports = {
  ...verifySlipOcr,
  ...purgeOldSlips,
  ...nightlyChunkGuard,
  ...walletFunctions,
  ...ga4AdSync,
  ...recordAdTelemetry,
  ...claimMonthlyCredit,
  syncUserClaims: userClaimsTrigger.syncUserClaims
};
