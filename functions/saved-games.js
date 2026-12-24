'use strict';

const { Timestamp } = require('firebase-admin/firestore');

async function savedGamesReport(firestore, now = new Date()) {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const firstDay = today - 29 * 86_400_000;
  const byGame = new Map();
  const daily = new Map();
  const dailyByGame = new Map();
  let totalSaved = 0;

  const documents = firestore.collectionGroup('games').select('gameSlug', 'completedAt').stream();
  for await (const document of documents) {
    const parts = document.ref.path.split('/');
    if (parts.length !== 4 || parts[0] !== 'users' || parts[2] !== 'games') continue;
    const { gameSlug, completedAt } = document.data();
    if (typeof gameSlug !== 'string' || !gameSlug || !(completedAt instanceof Timestamp)) {
      throw new Error('Saved game has invalid reporting fields.');
    }
    totalSaved++;
    byGame.set(gameSlug, (byGame.get(gameSlug) ?? 0) + 1);
    const date = completedAt.toDate();
    const day = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
    if (day >= firstDay && day <= today) {
      const key = date.toISOString().slice(0, 10);
      daily.set(key, (daily.get(key) ?? 0) + 1);
      if (!dailyByGame.has(key)) dailyByGame.set(key, new Map());
      const games = dailyByGame.get(key);
      games.set(gameSlug, (games.get(gameSlug) ?? 0) + 1);
    }
  }
  return {
    totalSaved,
    endDate: new Date(today).toISOString().slice(0, 10),
    byGame: Array.from(byGame, ([game, count]) => ({ game, count })).sort((a, b) => a.game.localeCompare(b.game)),
    daily: Array.from(daily, ([date, count]) => ({ date, count })).sort((a, b) => a.date.localeCompare(b.date)),
    dailyByGame: Array.from(dailyByGame, ([date, games]) =>
      Array.from(games, ([game, count]) => ({ date, game, count }))).flat()
      .sort((a, b) => a.date.localeCompare(b.date) || a.game.localeCompare(b.game)),
  };
}

/**
 * Keeps a result for a while and shares one that is still loading. The report reads every saved game
 * of every user, so opening or refreshing the page must not pay for that each time.
 */
function keepFor(duration, load) {
  let kept = null;
  return (now = Date.now()) => {
    if (!kept || now - kept.at >= duration) {
      const entry = { at: now, value: load() };
      kept = entry;
      entry.value.catch(() => { if (kept === entry) kept = null; });
    }
    return kept.value;
  };
}

module.exports = { savedGamesReport, keepFor };
