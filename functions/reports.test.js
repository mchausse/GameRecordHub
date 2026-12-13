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

test('builds reports for the funnel, selected language and game openings', () => {
  const reports = reportRequests();
  assert.equal(reports.length, 5);
  assert.equal(reports[3].dimensionFilter.filter.stringFilter.value, 'language_used');
  assert.equal(reports[4].dimensionFilter.filter.stringFilter.value, 'game_started');
  assert.equal(reports[4].dimensions[0].name, 'customEvent:game_slug');
});

test('maps distinct visitors and per-game openings without conflating event counts', () => {
  const result = transformReports([
    { rows: [row(['site_visit'], [10, 25]), row(['game_started'], [7, 9]), row(['game_saved'], [4, 8])] },
    { rows: [row(['castle-combo'], [8])] },
    { rows: [row(['20261212', 'castle-combo'], [3])] },
    { rows: [row(['fr-CA'], [6]), row(['en-US'], [4])] },
    { rows: [row(['castle-combo'], [8])] },
  ]);
  assert.deepEqual(result, {
    funnel: { site_visit: 10, game_started: 7, game_saved: 4 },
    totalSaved: 8, byGame: [{ game: 'castle-combo', count: 8 }],
    daily: [{ date: '2026-12-12', game: 'castle-combo', count: 3 }],
    languages: [{ language: 'fr-CA', users: 6 }, { language: 'en-US', users: 4 }],
    openings: [{ game: 'castle-combo', count: 8 }],
  });
});

test('handles empty reports and rejects incomplete or malformed results', () => {
  assert.deepEqual(transformReports([{}, {}, {}, {}, {}]), {
    funnel: { site_visit: 0, game_started: 0, game_saved: 0 },
    totalSaved: 0, byGame: [], daily: [],
    languages: [], openings: [],
  });
  assert.throws(() => transformReports([{}]), /Incomplete/);
  assert.throws(() => transformReports([{}, {}, {}, {}, { rows: [row(['game'], ['bad'])] }]), /metric/);
  assert.throws(() => transformReports([{}, { rowCount: 1 }, {}, {}, {}]), /incomplete or restricted/);
  assert.throws(() => transformReports([{}, {}, { metadata: { subjectToThresholding: true } }, {}, {}]), /restricted/);
  assert.throws(() => transformReports([{}, {}, {}, { metadata: { samplingMetadatas: [{}] } }, {}]), /restricted/);
});
