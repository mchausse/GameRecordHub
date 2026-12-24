'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Timestamp } = require('firebase-admin/firestore');
const { savedGamesReport, keepFor } = require('./saved-games');

const game = (path, gameSlug, completedAt) => ({
  ref: { path },
  data: () => ({ gameSlug, completedAt: Timestamp.fromDate(new Date(completedAt)) }),
});

test('aggregates all saved formats and UTC days, excluding other collection paths', async () => {
  const documents = [
    game('users/a/games/1', 'lost-cities', '2026-11-14T00:00:00Z'),
    game('users/a/games/2', 'sea-salt-paper', '2026-12-13T23:59:59Z'),
    game('users/b/games/3', 'castle-combo', '2026-12-13T00:00:00Z'),
    game('users/b/games/4', 'concordia', '2026-11-13T23:59:59Z'),
    game('users/c/games/5', 'castles-of-burgundy', '2026-12-14T00:00:00Z'),
    game('users/b/games/7', 'sea-salt-paper', '2026-12-13T10:00:00Z'),
    game('other/a/games/6', 'unrelated', '2026-12-13T00:00:00Z'),
  ];
  const firestore = {
    collectionGroup: (name) => {
      assert.equal(name, 'games');
      return { select: (...fields) => {
        assert.deepEqual(fields, ['gameSlug', 'completedAt']);
        return { stream: () => documents };
      } };
    },
  };
  assert.deepEqual(await savedGamesReport(firestore, new Date('2026-12-13T12:00:00Z')), {
    totalSaved: 6,
    endDate: '2026-12-13',
    byGame: [
      { game: 'castle-combo', count: 1 }, { game: 'castles-of-burgundy', count: 1 },
      { game: 'concordia', count: 1 }, { game: 'lost-cities', count: 1 },
      { game: 'sea-salt-paper', count: 2 },
    ],
    daily: [{ date: '2026-11-14', count: 1 }, { date: '2026-12-13', count: 3 }],
    dailyByGame: [
      { date: '2026-11-14', game: 'lost-cities', count: 1 },
      { date: '2026-12-13', game: 'castle-combo', count: 1 },
      { date: '2026-12-13', game: 'sea-salt-paper', count: 2 },
    ],
  });
});

test('returns an empty report and rejects malformed records or read failures', async () => {
  const db = (documents) => ({ collectionGroup: () => ({ select: () => ({ stream: () => documents }) }) });
  assert.deepEqual(await savedGamesReport(db([]), new Date('2026-12-13T12:00:00Z')),
    { totalSaved: 0, endDate: '2026-12-13', byGame: [], daily: [], dailyByGame: [] });
  await assert.rejects(savedGamesReport(db([{ ref: { path: 'users/a/games/1' }, data: () => ({}) }])), /invalid reporting fields/);
  async function* failingStream() { throw new Error('read failed'); }
  await assert.rejects(savedGamesReport(db(failingStream())), /read failed/);
});

test('keeps a report for a while, shares one that is loading, and never keeps a failure', async () => {
  let calls = 0;
  let fail = true;
  const report = keepFor(1000, async () => { calls++; if (fail) throw new Error('down'); return calls; });
  await assert.rejects(report(0), /down/);
  fail = false;
  assert.deepEqual(await Promise.all([report(1), report(2)]), [2, 2]);
  assert.equal(await report(1000), 2);
  assert.equal(await report(1001), 3);
});
