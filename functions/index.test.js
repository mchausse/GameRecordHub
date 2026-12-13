'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { analyticsReport } = require('./index');

test('deploys the callable with the configured reporting service account', () => {
  assert.equal(JSON.parse(JSON.stringify(analyticsReport.__endpoint.serviceAccountEmail)),
    'params.GA4_REPORTING_SERVICE_ACCOUNT');
});

test('rejects callers without the admin claim', async () => {
  await assert.rejects(analyticsReport.run({}), (error) => error.code === 'unauthenticated');
  await assert.rejects(analyticsReport.run({ auth: { token: {} } }), (error) => error.code === 'permission-denied');
  await assert.rejects(analyticsReport.run({ auth: { token: { admin: 'true' } } }), (error) => error.code === 'permission-denied');
});
