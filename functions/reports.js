'use strict';

const eventFilter = (eventName) => ({
  filter: { fieldName: 'eventName', stringFilter: { value: eventName } },
});
// Tracking went live on this day. Starting earlier makes Analytics report the results as truncated.
const TRACKING_START = '2026-12-13';
const range = (startDate) => [{ startDate, endDate: 'today' }];

function reportRequests() {
  return [
    { dateRanges: range(TRACKING_START), dimensions: [{ name: 'eventName' }],
      metrics: [{ name: 'totalUsers' }, { name: 'eventCount' }],
      dimensionFilter: { filter: { fieldName: 'eventName', inListFilter: {
        values: ['site_visit', 'game_started', 'game_saved'],
      } } } },
    { dateRanges: range(TRACKING_START), dimensions: [{ name: 'customEvent:game_slug' }],
      metrics: [{ name: 'eventCount' }], dimensionFilter: eventFilter('game_saved') },
    { dateRanges: range('29daysAgo'), dimensions: [{ name: 'date' }, { name: 'customEvent:game_slug' }],
      metrics: [{ name: 'eventCount' }], dimensionFilter: eventFilter('game_saved'),
      orderBys: [{ dimension: { dimensionName: 'date' } }], limit: '10000' },
    { dateRanges: range(TRACKING_START), dimensions: [{ name: 'customEvent:app_language' }],
      metrics: [{ name: 'totalUsers' }], dimensionFilter: eventFilter('language_used') },
    { dateRanges: range(TRACKING_START), dimensions: [{ name: 'customEvent:game_slug' }],
      metrics: [{ name: 'eventCount' }], dimensionFilter: eventFilter('game_started') },
  ];
}

function dailyReportRequests() {
  const daily = (dimensions, metric, event) => ({
    dateRanges: range('29daysAgo'),
    dimensions: [{ name: 'date' }, ...dimensions.map((name) => ({ name }))],
    metrics: [{ name: metric }],
    dimensionFilter: eventFilter(event),
    orderBys: [{ dimension: { dimensionName: 'date' } }],
    limit: '10000',
  });
  return [
    daily([], 'totalUsers', 'site_visit'),
    daily(['customEvent:game_slug'], 'eventCount', 'game_started'),
    daily(['customEvent:app_language'], 'totalUsers', 'language_used'),
  ];
}

function parseCount(value) {
  if (!/^\d+$/.test(value ?? '')) throw new Error('Invalid Analytics metric.');
  const result = Number(value);
  if (!Number.isSafeInteger(result)) throw new Error('Analytics metric is too large.');
  return result;
}

function transformRealtimeReport(report) {
  const rows = report?.rows ?? [];
  if (report?.metricHeaders?.length !== 1 || report.metricHeaders[0].name !== 'activeUsers'
      || !Array.isArray(rows) || !Number.isInteger(report.rowCount) || report.rowCount !== rows.length
      || rows.length > 1 || (rows.length === 1 && rows[0]?.metricValues?.length !== 1)) {
    throw new Error('Realtime Analytics report is incomplete or malformed.');
  }
  return rows.length ? parseCount(rows[0].metricValues?.[0]?.value) : 0;
}

function validateReports(reports, count) {
  if (!reports || reports.length !== count) throw new Error('Incomplete Analytics reports.');
  reports.forEach((report, index) => {
    const metadata = report?.metadata;
    const problems = [
      !report && 'missing',
      report?.rowCount != null && Number(report.rowCount) > (report.rows?.length ?? 0) && 'missing rows',
      metadata?.subjectToThresholding && 'thresholding',
      metadata?.dataLossFromOtherRow && 'data loss from other row',
      metadata?.samplingMetadatas?.length && 'sampling',
      metadata?.dataTruncationReasons?.length && `truncation ${JSON.stringify(metadata.dataTruncationReasons)}`,
    ].filter(Boolean);
    if (problems.length) {
      throw new Error(`Analytics report ${index} is incomplete or restricted: ${problems.join(', ')}.`);
    }
  });
}

function transformReports(reports) {
  validateReports(reports, 5);
  const rows = reports.map((report) => report.rows ?? []);
  const funnel = { site_visit: 0, game_started: 0, game_saved: 0 };
  let totalSaved = 0;
  for (const row of rows[0]) {
    const event = row.dimensionValues?.[0]?.value;
    if (event === 'site_visit' || event === 'game_started' || event === 'game_saved') {
      funnel[event] = parseCount(row.metricValues?.[0]?.value);
      if (event === 'game_saved') totalSaved = parseCount(row.metricValues?.[1]?.value);
    }
  }
  const byGame = rows[1].map((row) => ({
    game: row.dimensionValues?.[0]?.value ?? '(not set)',
    count: parseCount(row.metricValues?.[0]?.value),
  }));
  const daily = rows[2].map((row) => {
    const date = row.dimensionValues?.[0]?.value ?? '';
    if (!/^\d{8}$/.test(date)) throw new Error('Invalid Analytics date.');
    return { date: `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`,
      game: row.dimensionValues?.[1]?.value ?? '(not set)', count: parseCount(row.metricValues?.[0]?.value) };
  });
  const languages = rows[3].map((row) => ({
    language: row.dimensionValues?.[0]?.value ?? '(not set)',
    users: parseCount(row.metricValues?.[0]?.value),
  }));
  const openings = rows[4].map((row) => ({
    game: row.dimensionValues?.[0]?.value ?? '(not set)',
    count: parseCount(row.metricValues?.[0]?.value),
  }));
  return { funnel, totalSaved, byGame, daily, languages, openings };
}

function transformDailyReports(reports, now = new Date()) {
  validateReports(reports, 3);
  const timeZone = reports[0].metadata?.timeZone;
  if (!timeZone || reports.some((report) => report.metadata?.timeZone !== timeZone)) {
    throw new Error('Analytics report time zone is missing or inconsistent.');
  }
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  const datePart = (type) => parts.find((part) => part.type === type)?.value;
  const endDate = `${datePart('year')}-${datePart('month')}-${datePart('day')}`;
  const parseDate = (row) => {
    const date = row.dimensionValues?.[0]?.value ?? '';
    if (!/^\d{8}$/.test(date)) throw new Error('Invalid Analytics date.');
    return `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`;
  };
  const dimension = (row) => {
    const value = row.dimensionValues?.[1]?.value;
    if (typeof value !== 'string' || !value) throw new Error('Invalid Analytics dimension.');
    return value;
  };
  return {
    endDate, timeZone,
    visitors: (reports[0].rows ?? []).map((row) => ({
      date: parseDate(row), count: parseCount(row.metricValues?.[0]?.value),
    })),
    openings: (reports[1].rows ?? []).map((row) => ({
      date: parseDate(row), game: dimension(row), count: parseCount(row.metricValues?.[0]?.value),
    })),
    languages: (reports[2].rows ?? []).map((row) => ({
      date: parseDate(row), language: dimension(row), count: parseCount(row.metricValues?.[0]?.value),
    })),
  };
}

module.exports = { reportRequests, dailyReportRequests, transformReports, transformDailyReports, transformRealtimeReport };
