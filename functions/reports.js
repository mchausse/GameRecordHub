'use strict';

const eventFilter = (eventName) => ({
  filter: { fieldName: 'eventName', stringFilter: { value: eventName } },
});
const range = (startDate) => [{ startDate, endDate: 'today' }];

function reportRequests() {
  return [
    { dateRanges: range('2020-01-01'), dimensions: [{ name: 'eventName' }],
      metrics: [{ name: 'totalUsers' }, { name: 'eventCount' }],
      dimensionFilter: { filter: { fieldName: 'eventName', inListFilter: {
        values: ['site_visit', 'game_started', 'game_saved'],
      } } } },
    { dateRanges: range('2020-01-01'), dimensions: [{ name: 'customEvent:game_slug' }],
      metrics: [{ name: 'eventCount' }], dimensionFilter: eventFilter('game_saved') },
    { dateRanges: range('29daysAgo'), dimensions: [{ name: 'date' }, { name: 'customEvent:game_slug' }],
      metrics: [{ name: 'eventCount' }], dimensionFilter: eventFilter('game_saved'),
      orderBys: [{ dimension: { dimensionName: 'date' } }], limit: '10000' },
    { dateRanges: range('2020-01-01'), dimensions: [{ name: 'customEvent:app_language' }],
      metrics: [{ name: 'totalUsers' }], dimensionFilter: eventFilter('language_used') },
    { dateRanges: range('2020-01-01'), dimensions: [{ name: 'customEvent:game_slug' }],
      metrics: [{ name: 'eventCount' }], dimensionFilter: eventFilter('game_started') },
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

function transformReports(reports) {
  if (!reports || reports.length !== 5) throw new Error('Incomplete Analytics reports.');
  for (const report of reports) {
    if (!report || (report.rowCount != null && Number(report.rowCount) > (report.rows?.length ?? 0))
        || report.metadata?.subjectToThresholding || report.metadata?.dataLossFromOtherRow
        || report.metadata?.samplingMetadatas?.length) {
      throw new Error('Analytics report is incomplete or restricted.');
    }
  }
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

module.exports = { reportRequests, transformReports, transformRealtimeReport };
