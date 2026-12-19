import assert from 'node:assert/strict';
import { deleteApp, initializeApp } from 'firebase/app';
import { connectFirestoreEmulator, doc, getDoc, getFirestore, serverTimestamp, setDoc, setLogLevel, updateDoc, writeBatch } from 'firebase/firestore';

setLogLevel('silent');
const app = initializeApp({ projectId: 'demo-clank-catacombs', apiKey: 'demo' }, 'owner');
const db = getFirestore(app);
connectFirestoreEmulator(db, '127.0.0.1', 8080, { mockUserToken: { sub: 'owner', user_id: 'owner' } });
const otherApp = initializeApp({ projectId: 'demo-clank-catacombs', apiKey: 'demo' }, 'other');
const other = getFirestore(otherApp);
connectFirestoreEmulator(other, '127.0.0.1', 8080, { mockUserToken: { sub: 'other', user_id: 'other' } });
const denied = (promise) => assert.rejects(promise, (error) => error.code === 'permission-denied');
const ref = (id) => doc(db, 'users', 'owner', 'games', id);
function save(id, record, scores) {
  const game = ref(id);
  const batch = writeBatch(db);
  batch.set(game, record);
  scores.forEach((score, index) => batch.set(doc(game, 'scores', String(index)), {
    score, index, total: record.totals[index], createdAt: serverTimestamp(),
  }));
  return batch.commit();
}

try {
  for (let index = 0; index < 4; index++) {
    await setDoc(doc(db, 'users', 'owner', 'players', `player-${index}`), {
      ownerUid: 'owner', name: `Player ${index + 1}`, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
  }
  for (const count of [2, 3, 4]) {
    for (const format of ['temporary', 'saved', 'mixed']) {
      const names = Array.from({ length: count }, (_, index) => `Player ${index + 1}`);
      const ids = names.map((_, index) => format === 'saved' || (format === 'mixed' && index % 2 === 0) ? `player-${index}` : null);
      const scores = names.map((_, index) => index === 0
        ? { values: [10, 5, 0, 0], tieBreak: 10, outcome: 'escaped' }
        : index === 1 ? { values: [15, 20, 0, 0], tieBreak: 15, outcome: 'rescued' }
          : { values: [30, 99, 99, 99], tieBreak: 0, outcome: 'lost' });
      const record = {
        ownerUid: 'owner', gameSlug: 'clank-catacombs', playerNames: names, playerIds: ids,
        totals: names.map((_, index) => index < 2 ? 35 : 0), tieBreaks: scores.map((score) => score.tieBreak),
        leaderIndex: 1, winnerIndex: 1, winnerName: names[1], winnerPlayerId: ids[1],
        createdAt: serverTimestamp(), completedAt: serverTimestamp(),
      };
      const id = `clank-${count}-${format}`;
      await save(id, record, scores);
      assert.deepEqual((await getDoc(doc(ref(id), 'scores', '0'))).data().score, scores[0]);
      await denied(getDoc(doc(other, ref(id).path)));
      await denied(updateDoc(ref(id), { winnerIndex: 0 }));
      await denied(save(`${id}-winner`, { ...record, leaderIndex: 0, winnerIndex: 0, winnerName: names[0], winnerPlayerId: ids[0] }, scores));
      await denied(save(`${id}-total`, { ...record, totals: names.map(() => 35) }, scores.map((score, index) =>
        index === 0 ? { ...score, outcome: 'lost', tieBreak: 0 } : score)));
      await denied(save(`${id}-no-artifact`, record, scores.map((score, index) =>
        index === 0 ? { ...score, values: [0, 5, 0, 0], tieBreak: 0 } : score)));
      await denied(save(`${id}-outcome`, record, scores.map((score, index) =>
        index === 0 ? { ...score, outcome: 'invalid' } : score)));
      const lost = scores.map((score) => ({ ...score, outcome: 'lost', tieBreak: 0 }));
      const allLost = { ...record, totals: names.map(() => 0), tieBreaks: names.map(() => 0),
        leaderIndex: 0, winnerIndex: null, winnerName: 'Tie', winnerPlayerId: null };
      await save(`${id}-all-lost`, allLost, lost);
      await denied(save(`${id}-false-loss-winner`, {
        ...allLost, winnerIndex: 0, winnerName: names[0], winnerPlayerId: ids[0],
      }, lost));
      await denied(setDoc(ref(`${id}-missing-scores`), record));
    }
  }
  console.log('Clank! Catacombs rules passed for all supported counts and player formats.');
} finally {
  await deleteApp(app);
  await deleteApp(otherApp);
}
