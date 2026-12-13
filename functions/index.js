'use strict';

const { BetaAnalyticsDataClient } = require('@google-analytics/data');
const { initializeApp } = require('firebase-admin/app');
const firestoreAdmin = require('firebase-admin/firestore');
const { defineString } = require('firebase-functions/params');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const logger = require('firebase-functions/logger');
const { reportRequests, dailyReportRequests, transformReports, transformDailyReports, transformRealtimeReport } = require('./reports');
const { savedGamesReport } = require('./saved-games');

initializeApp();

const propertyId = defineString('GA4_PROPERTY_ID', {
  description: 'Numeric Google Analytics 4 property ID',
});
const reportingServiceAccount = defineString('GA4_REPORTING_SERVICE_ACCOUNT', {
  description: 'Service account with Viewer access to the GA4 property',
});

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

async function savedGamesReportHandler(request) {
  requireAdmin(request);
  try {
    return await savedGamesReport(firestoreAdmin.getFirestore());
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
