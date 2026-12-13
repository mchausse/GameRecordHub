'use strict';

const { BetaAnalyticsDataClient } = require('@google-analytics/data');
const { defineString } = require('firebase-functions/params');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const logger = require('firebase-functions/logger');
const { reportRequests, transformReports, transformRealtimeReport } = require('./reports');

const propertyId = defineString('GA4_PROPERTY_ID', {
  description: 'Numeric Google Analytics 4 property ID',
});
const reportingServiceAccount = defineString('GA4_REPORTING_SERVICE_ACCOUNT', {
  description: 'Service account with Viewer access to the GA4 property',
});

function adminProperty(request) {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in to access analytics.');
  if (request.auth.token.admin !== true) throw new HttpsError('permission-denied', 'Admin access required.');
  const id = propertyId.value();
  if (!/^\d+$/.test(id)) throw new HttpsError('failed-precondition', 'Analytics property is not configured.');
  return `properties/${id}`;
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

const callableOptions = {
  region: 'us-central1',
  minInstances: 0,
  maxInstances: 1,
  serviceAccount: reportingServiceAccount,
};

exports.analyticsReport = onCall(callableOptions, analyticsReportHandler);
exports.analyticsRealtime = onCall(callableOptions, analyticsRealtimeHandler);
