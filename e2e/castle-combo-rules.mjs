import assert from 'node:assert/strict';
import { deleteApp, initializeApp } from 'firebase/app';
import { connectFirestoreEmulator, doc, getDoc, getFirestore, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';

const projectId = 'demo-castle-combo';
const app = initializeApp({ projectId, apiKey: 'demo' }, 'owner');
const db = getFirestore(app);
connectFirestoreEmulator(db, '127.0.0.1', 8080, { mockUserToken: { sub: 'owner', user_id: 'owner' } });
const otherApp = initializeApp({ projectId, apiKey: 'demo' }, 'other');
const otherDb = getFirestore(otherApp);
connectFirestoreEmulator(otherDb, '127.0.0.1', 8080, { mockUserToken: { sub: 'other', user_id: 'other' } });

const denied = (promise) => assert.rejects(promise, (error) => error.code === 'permission-denied');
const gameRef = (id) => doc(db, 'users', 'owner', 'games', id);
const save = (ref, record, scores) => {
  const batch = writeBatch(db);
  batch.set(ref, record);
  scores.forEach((score, index) => batch.set(doc(ref, 'scores', String(index)), {
    score, index, total: score.cardScores.reduce((sum, value) => sum + value, score.keys),
    createdAt: serverTimestamp(),
  }));
  return batch.commit();
};

try {
  const savedIds = Array.from({ length: 4 }, (_, i) => `player-${i}`);
  for (const id of savedIds) {
    await setDoc(doc(db, 'users', 'owner', 'players', id), {
      ownerUid: 'owner', name: id, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
  }
  for (const count of [1, 2, 3, 4]) {
    for (const playerFormat of ['temporary', 'saved', 'mixed']) {
      const names = Array.from({ length: count }, (_, i) => `Player ${i + 1}`);
      const ids = names.map((_, i) => playerFormat === 'saved' || (playerFormat === 'mixed' && i % 2 === 0)
        ? savedIds[i] : null);
      const scores = names.map((_, i) => ({ cardScores: [i + 1, 0, 0, 0, 0, 0, 0, 0, 0], keys: 1, gold: i }));
      const record = {
        ownerUid: 'owner', gameSlug: 'castle-combo', playerNames: names, playerIds: ids,
        totals: scores.map((score) => score.cardScores[0] + score.keys),
        winnerName: names[count - 1], winnerPlayerId: ids[count - 1],
        createdAt: serverTimestamp(), completedAt: serverTimestamp(),
      };
      const id = `${count}-${playerFormat}`;
      console.log(`Checking ${id}`);
      await save(gameRef(id), record, scores);
      assert.deepEqual((await getDoc(doc(gameRef(id), 'scores', '0'))).data().score, scores[0]);
      await denied(getDoc(doc(otherDb, gameRef(id).path)));
      await denied(updateDoc(gameRef(id), { winnerName: 'tampered' }));
      await denied(updateDoc(doc(gameRef(id), 'scores', '0'), { total: 999 }));
      await denied(save(gameRef(`bad-total-${id}`), { ...record, totals: names.map(() => 999) }, scores));
      await denied(save(gameRef(`extra-${id}`), { ...record, extra: true }, scores));
      for (let index = 0; index < count; index++) {
        const badScores = scores.map((score, i) => i === index
          ? { ...score, cardScores: [-100, ...score.cardScores.slice(1)] } : score);
        const badTotals = record.totals.map((total, i) => i === index ? -99 : total);
        await denied(save(gameRef(`bad-score-${id}-${index}`), { ...record, totals: badTotals }, badScores));
      }
      await denied(setDoc(gameRef(`missing-scores-${id}`), record));
      if (playerFormat === 'saved') {
        await denied(save(gameRef(`missing-player-${id}`),
          { ...record, playerIds: ids.map((id, i) => i === 0 ? 'missing' : id),
            winnerPlayerId: count === 1 ? 'missing' : record.winnerPlayerId }, scores));
        if (count > 1) {
          await denied(save(gameRef(`duplicate-player-${id}`),
            { ...record, playerIds: ids.map((id, i) => i === 1 ? ids[0] : id),
              winnerPlayerId: count === 2 ? ids[0] : record.winnerPlayerId }, scores));
        }
      }
    }
  }
  const solo = {
    ownerUid: 'owner', gameSlug: 'castle-combo', playerNames: ['Solo'], playerIds: [null],
    scores: [{ cardScores: Array(9).fill(0), keys: 0, gold: 0 }], totals: [0],
    winnerName: 'Solo', winnerPlayerId: null, createdAt: serverTimestamp(), completedAt: serverTimestamp(),
  };
  await setDoc(gameRef('legacy-solo'), solo);
  await denied(setDoc(doc(gameRef('orphan'), 'scores', '0'), {
    score: solo.scores[0], index: 0, total: 0, createdAt: serverTimestamp(),
  }));
  const { scores: soloScores, ...soloSummary } = solo;
  await denied(save(doc(db, 'users', 'other', 'games', 'unauthorized'), soloSummary, soloScores));
  const extremeScores = [{ cardScores: [-99, 999, 0, 0, 0, 0, 0, 0, 0], keys: 99, gold: 999 }];
  await save(gameRef('boundary-values'), { ...soloSummary, totals: [999] }, extremeScores);
  const tied = {
    ...soloSummary, playerNames: ['A', 'B'], playerIds: [null, null], totals: [0, 0],
    winnerName: 'Tie', winnerPlayerId: null,
  };
  await save(gameRef('tie'), tied, [soloScores[0], soloScores[0]]);
  console.log('Castle Combo rules: 1–4 players and denial checks passed.');
} finally {
  await deleteApp(app);
  await deleteApp(otherApp);
}
