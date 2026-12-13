'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { BetaAnalyticsDataClient } = require('@google-analytics/data');
const logger = require('firebase-functions/logger');
const { analyticsReport, analyticsRealtime } = require('./index');

test('deploys the callable with the configured reporting service account', () => {
  for (const callable of [analyticsReport, analyticsRealtime]) {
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
  for (const callable of [analyticsReport, analyticsRealtime]) {
    await assert.rejects(callable.run({}), (error) => error.code === 'unauthenticated');
    await assert.rejects(callable.run({ auth: { token: {} } }), (error) => error.code === 'permission-denied');
    await assert.rejects(callable.run({ auth: { token: { admin: 'true' } } }), (error) => error.code === 'permission-denied');
  }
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
