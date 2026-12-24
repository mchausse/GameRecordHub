'use strict';

const { BetaAnalyticsDataClient } = require('@google-analytics/data');
const { initializeApp } = require('firebase-admin/app');
const authAdmin = require('firebase-admin/auth');
const firestoreAdmin = require('firebase-admin/firestore');
const nodemailer = require('nodemailer');
const { defineSecret, defineString } = require('firebase-functions/params');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const logger = require('firebase-functions/logger');
const { reportRequests, dailyReportRequests, transformReports, transformDailyReports, transformRealtimeReport } = require('./reports');
const { savedGamesReport, keepFor } = require('./saved-games');
const { deleteAccountData } = require('./account');
const { parseFeedback, feedbackEmail, createLimiter } = require('./feedback');

initializeApp();

const propertyId = defineString('GA4_PROPERTY_ID', {
  description: 'Numeric Google Analytics 4 property ID',
});
const reportingServiceAccount = defineString('GA4_REPORTING_SERVICE_ACCOUNT', {
  description: 'Service account with Viewer access to the GA4 property',
});

const feedbackAddress = defineString('FEEDBACK_EMAIL', {
  description: 'Gmail address that sends and receives feedback messages',
});
const feedbackPassword = defineSecret('FEEDBACK_SMTP_PASSWORD');
const allowFeedback = createLimiter({ perSender: 5, total: 30 });

function requireAdmin(request) {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in to access analytics.');
  if (request.auth.token.admin !== true) throw new HttpsError('permission-denied', 'Admin access required.');
}

function adminProperty(request) {
  requireAdmin(request);
  const id = propertyId.value();
  if (!/^\d+$/.test(id)) throw new HttpsError('failed-precondition', 'Analytics property is not configured.');
  return `properties/${id}`;
}

const recentSavedGamesReport = keepFor(600_000, () => savedGamesReport(firestoreAdmin.getFirestore()));

async function savedGamesReportHandler(request) {
  requireAdmin(request);
  try {
    return await recentSavedGamesReport();
  } catch (error) {
    logger.error('Saved games report failed', error);
    throw new HttpsError('unavailable', 'Unable to load saved games report.');
  }
}

async function analyticsReportHandler(request) {
  const property = adminProperty(request);
  try {
    const client = new BetaAnalyticsDataClient();
    const [response] = await client.batchRunReports({
      property, requests: reportRequests(),
    });
    return transformReports(response.reports);
  } catch (error) {
    logger.error('Analytics report failed', error);
    throw new HttpsError('unavailable', 'Unable to load analytics reports.');
  }
}

async function analyticsRealtimeHandler(request) {
  const property = adminProperty(request);
  try {
    const client = new BetaAnalyticsDataClient();
    const [response] = await client.runRealtimeReport({
      property,
      metrics: [{ name: 'activeUsers' }],
      minuteRanges: [{ startMinutesAgo: 4, endMinutesAgo: 0 }],
    });
    return { activeUsers: transformRealtimeReport(response) };
  } catch (error) {
    logger.error('Realtime analytics report failed', error);
    throw new HttpsError('unavailable', 'Unable to load realtime analytics.');
  }
}

async function analyticsDailyHandler(request) {
  const property = adminProperty(request);
  try {
    const client = new BetaAnalyticsDataClient();
    const [response] = await client.batchRunReports({ property, requests: dailyReportRequests() });
    return transformDailyReports(response.reports);
  } catch (error) {
    logger.error('Daily analytics report failed', error);
    throw new HttpsError('unavailable', 'Unable to load daily analytics.');
  }
}

/** Open to guests, so it checks everything it receives and limits how much it sends. */
async function sendFeedbackHandler(request) {
  const feedback = parseFeedback(request.data);
  if (!feedback) throw new HttpsError('invalid-argument', 'Check your message and email address.');
  if (feedback.bot) return;
  const address = feedbackAddress.value();
  if (!address) throw new HttpsError('failed-precondition', 'Feedback is not configured.');
  if (!allowFeedback(request.rawRequest.ip)) throw new HttpsError('resource-exhausted', 'Too many messages. Try again later.');
  try {
    const transport = nodemailer.createTransport({
      service: 'gmail', auth: { user: address, pass: feedbackPassword.value() },
    });
    await transport.sendMail(feedbackEmail(feedback, address));
  } catch (error) {
    logger.error('Feedback email failed', error);
    throw new HttpsError('unavailable', 'Unable to send your message.');
  }
}

/** Deletes the caller's own account. The user ID only ever comes from their verified sign-in. */
async function deleteAccountHandler(request) {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in to delete your account.');
  try {
    await deleteAccountData(request.auth.uid, firestoreAdmin.getFirestore(), authAdmin.getAuth());
  } catch (error) {
    logger.error('Account deletion failed', error);
    throw new HttpsError('unavailable', 'Unable to delete this account.');
  }
}

const callableOptions = {
  region: 'us-central1',
  minInstances: 0,
  maxInstances: 1,
  serviceAccount: reportingServiceAccount,
};

exports.analyticsReport = onCall(callableOptions, analyticsReportHandler);
exports.analyticsRealtime = onCall(callableOptions, analyticsRealtimeHandler);
exports.analyticsDaily = onCall(callableOptions, analyticsDailyHandler);
exports.savedGamesReport = onCall(callableOptions, savedGamesReportHandler);
exports.sendFeedback = onCall({
  region: 'us-central1', minInstances: 0, maxInstances: 1, secrets: [feedbackPassword],
}, sendFeedbackHandler);
exports.deleteAccount = onCall({
  region: 'us-central1', minInstances: 0, maxInstances: 1, timeoutSeconds: 300,
}, deleteAccountHandler);
