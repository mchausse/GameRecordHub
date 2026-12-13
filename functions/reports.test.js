'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { reportRequests, transformReports, transformRealtimeReport } = require('./reports');

const row = (dimensions, metrics) => ({
  dimensionValues: dimensions.map((value) => ({ value })),
  metricValues: metrics.map((value) => ({ value: String(value) })),
});

test('validates realtime active-user reports, including empty and malformed results', () => {
  const headers = [{ name: 'activeUsers' }];
  assert.equal(transformRealtimeReport({ metricHeaders: headers, rowCount: 0 }), 0);
  assert.equal(transformRealtimeReport({ metricHeaders: headers, rowCount: 1, rows: [row([], [12])] }), 12);
  assert.throws(() => transformRealtimeReport({ metricHeaders: headers, rowCount: 1 }), /incomplete/);
  assert.throws(() => transformRealtimeReport({ metricHeaders: headers, rowCount: 1, rows: [row([], ['bad'])] }), /metric/);
  assert.throws(() => transformRealtimeReport({ rowCount: 0 }), /malformed/);
  assert.throws(() => transformRealtimeReport({ metricHeaders: headers, rowCount: 2, rows: [row([], [1]), row([], [2])] }), /malformed/);
});

test('builds reports for saved games, funnel and selected language', () => {
  const reports = reportRequests();
  assert.equal(reports.length, 4);
  assert.equal(reports[2].dateRanges[0].startDate, '29daysAgo');
  assert.equal(reports[1].dimensionFilter.filter.stringFilter.value, 'game_saved');
  assert.equal(reports[3].dimensionFilter.filter.stringFilter.value, 'language_used');
});

test('maps distinct visitors and saved games without conflating event counts', () => {
  const result = transformReports([
    { rows: [row(['site_visit'], [10, 25]), row(['game_started'], [7, 9]), row(['game_saved'], [4, 8])] },
    { rows: [row(['castle-combo'], [8])] },
    { rows: [row(['20261212', 'castle-combo'], [3])] },
    { rows: [row(['fr-CA'], [6]), row(['en-US'], [4])] },
  ]);
  assert.deepEqual(result, {
    funnel: { site_visit: 10, game_started: 7, game_saved: 4 },
    totalSaved: 8, byGame: [{ game: 'castle-combo', count: 8 }],
    daily: [{ date: '2026-12-12', game: 'castle-combo', count: 3 }],
    languages: [{ language: 'fr-CA', users: 6 }, { language: 'en-US', users: 4 }],
  });
});

test('handles empty reports and rejects incomplete or malformed results', () => {
  assert.deepEqual(transformReports([{}, {}, {}, {}]), {
    funnel: { site_visit: 0, game_started: 0, game_saved: 0 },
    totalSaved: 0, byGame: [], daily: [], languages: [],
  });
  assert.throws(() => transformReports([{}]), /Incomplete/);
  assert.throws(() => transformReports([{}, {}, { rows: [row(['bad', 'game'], [1])] }, {}]), /date/);
  assert.throws(() => transformReports([{}, { rows: [row(['game'], ['bad'])] }, {}, {}]), /metric/);
  assert.throws(() => transformReports([{}, { rowCount: 1 }, {}, {}]), /incomplete or restricted/);
  assert.throws(() => transformReports([{}, {}, { metadata: { subjectToThresholding: true } }, {}]), /restricted/);
  assert.throws(() => transformReports([{}, {}, {}, { metadata: { samplingMetadatas: [{}] } }]), /restricted/);
});
