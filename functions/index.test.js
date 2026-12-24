'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { BetaAnalyticsDataClient } = require('@google-analytics/data');
const logger = require('firebase-functions/logger');
const firestoreAdmin = require('firebase-admin/firestore');
const { analyticsReport, analyticsRealtime, analyticsDaily, savedGamesReport } = require('./index');

test('deploys the callable with the configured reporting service account', () => {
  for (const callable of [analyticsReport, analyticsRealtime, analyticsDaily, savedGamesReport]) {
    assert.equal(JSON.parse(JSON.stringify(callable.__endpoint.serviceAccountEmail)),
      'params.GA4_REPORTING_SERVICE_ACCOUNT');
  }
});

test('reports realtime API failures and malformed responses as unavailable', async (t) => {
  const previous = process.env.GA4_PROPERTY_ID;
  process.env.GA4_PROPERTY_ID = '12345';
  t.after(() => {
    if (previous === undefined) delete process.env.GA4_PROPERTY_ID;
    else process.env.GA4_PROPERTY_ID = previous;
  });
  const request = t.mock.method(BetaAnalyticsDataClient.prototype, 'runRealtimeReport', async () => [{}]);
  const log = t.mock.method(logger, 'error', () => {});
  const admin = { auth: { token: { admin: true } } };
  await assert.rejects(analyticsRealtime.run(admin), (error) => error.code === 'unavailable');
  request.mock.mockImplementation(async () => { throw new Error('API error'); });
  await assert.rejects(analyticsRealtime.run(admin), (error) => error.code === 'unavailable');
  assert.equal(log.mock.callCount(), 2);
});

test('rejects callers without the admin claim', async () => {
  for (const callable of [analyticsReport, analyticsRealtime, analyticsDaily, savedGamesReport]) {
    await assert.rejects(callable.run({}), (error) => error.code === 'unauthenticated');
    await assert.rejects(callable.run({ auth: { token: {} } }), (error) => error.code === 'permission-denied');
    await assert.rejects(callable.run({ auth: { token: { admin: 'true' } } }), (error) => error.code === 'permission-denied');
  }
});

test('returns saved aggregates for admins and reports database errors', async (t) => {
  const getFirestore = t.mock.method(firestoreAdmin, 'getFirestore', () => ({
    collectionGroup: () => ({ select: () => ({ stream: () => [] }) }),
  }));
  const log = t.mock.method(logger, 'error', () => {});
  const admin = { auth: { token: { admin: true } } };
  // First, because a result is kept for ten minutes and a failure never is.
  getFirestore.mock.mockImplementationOnce(() => { throw new Error('permission denied'); });
  await assert.rejects(savedGamesReport.run(admin), (error) => error.code === 'unavailable');
  assert.equal(log.mock.callCount(), 1);
  const calls = getFirestore.mock.callCount();
  const result = await savedGamesReport.run(admin);
  assert.deepEqual(await savedGamesReport.run(admin), result);
  assert.equal(getFirestore.mock.callCount(), calls + 1);
  assert.equal(result.totalSaved, 0);
  assert.match(result.endDate, /^\d{4}-\d{2}-\d{2}$/);
  assert.deepEqual(result.dailyByGame, []);
});

test('reports daily analytics failures without affecting other callables', async (t) => {
  const previous = process.env.GA4_PROPERTY_ID;
  process.env.GA4_PROPERTY_ID = '12345';
  t.after(() => {
    if (previous === undefined) delete process.env.GA4_PROPERTY_ID;
    else process.env.GA4_PROPERTY_ID = previous;
  });
  const request = t.mock.method(BetaAnalyticsDataClient.prototype, 'batchRunReports', async () => [{ reports: [] }]);
  const log = t.mock.method(logger, 'error', () => {});
  await assert.rejects(analyticsDaily.run({ auth: { token: { admin: true } } }),
    (error) => error.code === 'unavailable');
  assert.equal(request.mock.calls[0].arguments[0].requests.length, 3);
  assert.equal(log.mock.callCount(), 1);
});

test('returns daily reports to admins', async (t) => {
  const previous = process.env.GA4_PROPERTY_ID;
  process.env.GA4_PROPERTY_ID = '12345';
  t.after(() => {
    if (previous === undefined) delete process.env.GA4_PROPERTY_ID;
    else process.env.GA4_PROPERTY_ID = previous;
  });
  const metadata = { timeZone: 'UTC' };
  const request = t.mock.method(BetaAnalyticsDataClient.prototype, 'batchRunReports', async () => [{
    reports: [
      { metadata, rows: [{ dimensionValues: [{ value: '20261213' }], metricValues: [{ value: '4' }] }] },
      { metadata },
      { metadata },
    ],
  }]);
  const result = await analyticsDaily.run({ auth: { token: { admin: true } } });
  assert.deepEqual(result.visitors, [{ date: '2026-12-13', count: 4 }]);
  assert.equal(result.timeZone, 'UTC');
  assert.equal(request.mock.calls[0].arguments[0].property, 'properties/12345');
});

test('requests unique active users across the last five minutes', async (t) => {
  const previous = process.env.GA4_PROPERTY_ID;
  process.env.GA4_PROPERTY_ID = '12345';
  t.after(() => {
    if (previous === undefined) delete process.env.GA4_PROPERTY_ID;
    else process.env.GA4_PROPERTY_ID = previous;
  });
  const request = t.mock.method(BetaAnalyticsDataClient.prototype, 'runRealtimeReport', async () => [{
    metricHeaders: [{ name: 'activeUsers' }], rowCount: 1, rows: [{ metricValues: [{ value: '7' }] }],
  }]);
  const result = await analyticsRealtime.run({ auth: { token: { admin: true } } });
  assert.deepEqual(result, { activeUsers: 7 });
  assert.deepEqual(request.mock.calls[0].arguments[0], {
    property: 'properties/12345',
    metrics: [{ name: 'activeUsers' }],
    minuteRanges: [{ startMinutesAgo: 4, endMinutesAgo: 0 }],
  });
});
