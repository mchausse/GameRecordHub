import assert from 'node:assert/strict';
import { deleteApp, initializeApp } from 'firebase/app';
import { collection, connectFirestoreEmulator, doc, getDoc, getDocs, getFirestore, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';

const projectId = 'demo-dominion';
const app = initializeApp({ projectId, apiKey: 'demo' }, 'dominion-owner');
const db = getFirestore(app);
connectFirestoreEmulator(db, '127.0.0.1', 8080, { mockUserToken: { sub: 'owner', user_id: 'owner' } });
const otherApp = initializeApp({ projectId, apiKey: 'demo' }, 'dominion-other');
const otherDb = getFirestore(otherApp);
connectFirestoreEmulator(otherDb, '127.0.0.1', 8080, { mockUserToken: { sub: 'other', user_id: 'other' } });
const guestApp = initializeApp({ projectId, apiKey: 'demo' }, 'dominion-guest');
const guestDb = getFirestore(guestApp);
connectFirestoreEmulator(guestDb, '127.0.0.1', 8080);

const denied = (promise) => assert.rejects(promise, (error) => error.code === 'permission-denied');
const gameRef = (id) => doc(db, 'users', 'owner', 'games', id);
const emptyScore = () => ({ estates: 0, duchies: 0, provinces: 0, curses: 0, gardens: 0, deckSize: 0, adjustment: 0, turns: null });
const total = (score) => score.estates + 3 * score.duchies + 6 * score.provinces - score.curses
  + score.gardens * Math.floor(score.deckSize / 10) + score.adjustment;
const recordFor = (scores, ids, winnerIndex, tied = false) => ({
  ownerUid: 'owner', gameSlug: 'dominion',
  playerNames: scores.map((_, i) => `Player ${i + 1}`), playerIds: ids,
  totals: scores.map(total), turns: scores.map((score) => score.turns),
  winnerIndex, tied, winnerName: tied ? 'Tie' : `Player ${winnerIndex + 1}`,
  winnerPlayerId: tied ? null : ids[winnerIndex],
  createdAt: serverTimestamp(), completedAt: serverTimestamp(),
});
const save = (ref, record, scores, totals = scores.map(total)) => {
  const batch = writeBatch(db);
  batch.set(ref, record);
  scores.forEach((score, index) => batch.set(doc(ref, 'scores', String(index)), {
    score, index, total: totals[index], createdAt: serverTimestamp(),
  }));
  return batch.commit();
};

try {
  for (let i = 0; i < 4; i++) {
    await setDoc(doc(db, 'users', 'owner', 'players', `player-${i}`), {
      ownerUid: 'owner', name: `Player ${i + 1}`, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
  }
  for (const count of [2, 3, 4]) {
    for (const format of ['temporary', 'saved', 'mixed']) {
      const ids = Array.from({ length: count }, (_, i) => format === 'saved' || (format === 'mixed' && i % 2 === 0) ? `player-${i}` : null);
      const scores = ids.map((_, i) => ({ ...emptyScore(), estates: i + 1, gardens: 1, deckSize: 19 + i, adjustment: -4 }));
      const record = recordFor(scores, ids, count - 1);
      const ref = gameRef(`${count}-${format}`);
      await save(ref, record, scores);
      assert.deepEqual((await getDoc(doc(ref, 'scores', '0'))).data().score, scores[0]);
      await denied(getDoc(doc(otherDb, ref.path)));
      await denied(updateDoc(ref, { winnerName: 'tampered' }));
      await denied(updateDoc(doc(ref, 'scores', '0'), { total: 999 }));
      await denied(save(gameRef(`bad-total-${count}-${format}`), { ...record, totals: record.totals.map(() => 999) }, scores));
      await denied(save(gameRef(`wrong-winner-${count}-${format}`), { ...record, winnerIndex: 0, winnerName: 'Player 1', winnerPlayerId: ids[0] }, scores));
      await denied(save(gameRef(`extra-${count}-${format}`), { ...record, extra: true }, scores));
      await denied(setDoc(gameRef(`no-scores-${count}-${format}`), record));
      for (let i = 0; i < count; i++) {
        const invalid = scores.map((score, index) => index === i ? { ...score, gardens: -1 } : score);
        await denied(save(gameRef(`bad-score-${count}-${format}-${i}`), recordFor(invalid, ids, count - 1), invalid));
      }
    }
    const ids = Array(count).fill(null);
    const tied = ids.map((_, i) => ({ ...emptyScore(), estates: 6, turns: i === count - 1 ? 9 : 10 }));
    await save(gameRef(`turns-${count}`), recordFor(tied, ids, count - 1), tied);
    tied[count - 1].turns = 10;
    await save(gameRef(`tie-${count}`), recordFor(tied, ids, 0, true), tied);
    await denied(save(gameRef(`false-tie-${count}`), recordFor(tied, ids, 0), tied));
    tied[0].turns = null;
    await denied(save(gameRef(`missing-turns-${count}`), recordFor(tied, ids, 1), tied));
  }
  await denied(getDocs(collection(guestDb, 'users', 'owner', 'games')));
  assert.ok(!(await getDocs(collection(db, 'users', 'owner', 'games'))).empty);
  const scores = [{ ...emptyScore(), estates: 2, gardens: 1, deckSize: 2 }, emptyScore()];
  const ids = [null, null];
  await denied(save(gameRef('short-deck'), recordFor(scores, ids, 0), scores));
  const goodScores = [{ ...emptyScore(), adjustment: -10 }, { ...emptyScore(), adjustment: -20 }];
  const good = recordFor(goodScores, ids, 0);
  await save(gameRef('negative'), good, goodScores);
  await denied(save(gameRef('owner-hijack'), { ...good, ownerUid: 'other' }, goodScores));
  await denied(save(gameRef('bad-type'), good, [{ ...goodScores[0], estates: '1' }, goodScores[1]]));
  const fractional = [{ ...goodScores[0], adjustment: -10.5 }, goodScores[1]];
  await denied(save(gameRef('fraction'), recordFor(fractional, ids, 0), fractional));
  const overflow = [{ ...goodScores[0], estates: 1000 }, goodScores[1]];
  await denied(save(gameRef('overflow'), recordFor(overflow, ids, 0), overflow));
  await denied(save(gameRef('extra-score-field'), good, [{ ...goodScores[0], extra: true }, goodScores[1]]));
  const { curses: omitted, ...missingField } = goodScores[0];
  await denied(save(gameRef('missing-score-field'), good, [missingField, goodScores[1]], [-10, -20]));
  await denied(save(gameRef('false-shared-win'), { ...good, tied: true, winnerName: 'Tie', winnerPlayerId: null }, goodScores));
  await denied(save(gameRef('fake-timestamp'), { ...good, createdAt: new Date('2000-01-01') }, goodScores));
  await denied(setDoc(doc(gameRef('orphan'), 'scores', '0'), {
    score: goodScores[0], index: 0, total: -10, createdAt: serverTimestamp(),
  }));
  await denied(save(gameRef('duplicate-player'), { ...good, playerIds: ['player-0', 'player-0'], winnerPlayerId: 'player-0' }, goodScores));
  await denied(save(gameRef('missing-player'), { ...good, playerIds: ['missing', null], winnerPlayerId: 'missing' }, goodScores));
  for (const count of [1, 5]) {
    const invalidScores = Array.from({ length: count }, (_, i) => ({ ...emptyScore(), estates: i }));
    await denied(save(gameRef(`bad-count-${count}`), recordFor(invalidScores, Array(count).fill(null), count - 1), invalidScores));
  }
  console.log('Dominion rules: 2–4 players, scoring, tie-breaks and denial checks passed.');
} finally {
  await deleteApp(app);
  await deleteApp(otherApp);
  await deleteApp(guestApp);
}
