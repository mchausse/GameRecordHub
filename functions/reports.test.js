'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { reportRequests, dailyReportRequests, transformReports, transformDailyReports, transformRealtimeReport } = require('./reports');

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
  // Dates before tracking began make Analytics flag the report as truncated, which is rejected.
  for (const { dateRanges } of [0, 1, 3, 4].map((index) => reports[index])) {
    assert.deepEqual(dateRanges, [{ startDate: '2026-12-13', endDate: 'today' }]);
  }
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
  assert.throws(() => transformReports([{}, { metadata: { dataTruncationReasons: [{ dataTruncationDate: '2026-10-23' }] } }, {}, {}, {}]),
    /report 1 is incomplete or restricted: truncation .*2026-10-23/);
});

test('requests and maps daily visitors, openings by game, and languages in the property time zone', () => {
  const requests = dailyReportRequests();
  assert.equal(requests.length, 3);
  assert.deepEqual(requests.map((request) => request.metrics[0].name), ['totalUsers', 'eventCount', 'totalUsers']);
  assert.deepEqual(requests.map((request) => request.dimensionFilter.filter.stringFilter.value),
    ['site_visit', 'game_started', 'language_used']);
  const metadata = { timeZone: 'America/Toronto' };
  const result = transformDailyReports([
    { metadata, rows: [row(['20261212'], [8])] },
    { metadata, rows: [row(['20261212', 'concordia'], [3]), row(['20261212', 'castle-combo'], [5])] },
    { metadata, rows: [row(['20261212', 'fr-CA'], [4]), row(['20261212', 'en-CA'], [2])] },
  ], new Date('2026-12-13T02:00:00Z'));
  assert.deepEqual(result, {
    endDate: '2026-12-12', timeZone: 'America/Toronto',
    visitors: [{ date: '2026-12-12', count: 8 }],
    openings: [
      { date: '2026-12-12', game: 'concordia', count: 3 },
      { date: '2026-12-12', game: 'castle-combo', count: 5 },
    ],
    languages: [
      { date: '2026-12-12', language: 'fr-CA', count: 4 },
      { date: '2026-12-12', language: 'en-CA', count: 2 },
    ],
  });
});

test('rejects incomplete or invalid daily reports and accepts empty data', () => {
  const metadata = { timeZone: 'UTC' };
  const empty = [{ metadata }, { metadata }, { metadata }];
  assert.deepEqual(transformDailyReports(empty, new Date('2026-01-01T00:00:00Z')), {
    endDate: '2026-01-01', timeZone: 'UTC', visitors: [], openings: [], languages: [],
  });
  assert.throws(() => transformDailyReports([{}, {}, {}]), /time zone/);
  assert.throws(() => transformDailyReports([empty[0], { metadata: { timeZone: 'Europe/Paris' } }, empty[2]]), /time zone/);
  assert.throws(() => transformDailyReports([{ metadata, rows: [row(['bad'], [1])] }, empty[1], empty[2]]), /date/);
  assert.throws(() => transformDailyReports([empty[0], { metadata, rows: [row(['20260101'], [1])] }, empty[2]]), /dimension/);
  assert.throws(() => transformDailyReports([empty[0], { metadata: { ...metadata, subjectToThresholding: true } }, empty[2]]), /restricted/);
  assert.throws(() => transformDailyReports([empty[0], empty[1], { metadata: { ...metadata, dataTruncationReasons: [{}] } }]), /restricted/);
});
