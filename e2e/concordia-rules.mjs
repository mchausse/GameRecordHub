import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { connectFirestoreEmulator, deleteDoc, doc, getDoc, getFirestore, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';

const projectId = 'demo-concordia';
const app = initializeApp({ projectId, apiKey: 'demo' }, 'owner');
const db = getFirestore(app);
connectFirestoreEmulator(db, '127.0.0.1', 8080, { mockUserToken: { sub: 'owner', user_id: 'owner' } });
const otherApp = initializeApp({ projectId, apiKey: 'demo' }, 'other');
const otherDb = getFirestore(otherApp);
connectFirestoreEmulator(otherDb, '127.0.0.1', 8080, { mockUserToken: { sub: 'other', user_id: 'other' } });

const manual = () => ({ vesta: 4, jupiter: 2, saturnus: 2, mercurius: 4, mars: 4, minerva: 11 });
const denied = async (promise) => {
  await assert.rejects(promise, (error) => error.code === 'permission-denied');
};
const save = (ref, record, scores) => {
  const batch = writeBatch(db);
  batch.set(ref, record);
  scores.forEach((score, index) => batch.set(doc(ref, 'scores', String(index)), {
    score, index, baseTotal: Object.values(score).reduce((a, b) => a + b, 0), createdAt: serverTimestamp(),
  }));
  return batch.commit();
};

try {
  for (const count of [2, 3, 4, 5]) {
    for (const mode of ['calculated', 'manual']) {
      console.log(`Checking ${mode} with ${count} players`);
      const names = Array.from({ length: count }, (_, i) => `Player ${i + 1}`);
      const record = {
        ownerUid: 'owner', gameSlug: 'concordia', playerNames: names, playerIds: names.map(() => null),
        scoringMode: mode,
        totals: names.map((_, i) => i === 1 ? 34 : 27), concordiaHolder: 1, praefectusHolder: 0,
        winnerIndex: 1, winnerName: names[1], winnerPlayerId: null, createdAt: serverTimestamp(), completedAt: serverTimestamp(),
      };
      const scores = names.map(() => manual());
      const ref = doc(db, 'users', 'owner', 'games', `${mode}-${count}`);
      await save(ref, record, scores);
      await denied(getDoc(doc(otherDb, ref.path)));
      await denied(updateDoc(ref, { winnerName: 'tampered' }));
      await denied(save(doc(db, 'users', 'owner', 'games', `invalid-total-${mode}-${count}`),
        { ...record, totals: names.map(() => 999) }, scores));
      await denied(save(doc(db, 'users', 'owner', 'games', `invalid-winner-${mode}-${count}`),
        { ...record, winnerName: names[0] }, scores));
      await denied(save(doc(db, 'users', 'other', 'games', `unauthorized-${mode}-${count}`), record, scores));
      await denied(save(doc(db, 'users', 'owner', 'games', `extra-${mode}-${count}`),
        { ...record, extra: true }, scores));
    }
  }
  const ids = Array.from({ length: 5 }, (_, i) => `saved-${i}`);
  for (const id of ids) {
    await setDoc(doc(db, 'users', 'owner', 'players', id), {
      ownerUid: 'owner', name: id, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
  }
  const names = ['A', 'B', 'C', 'D', 'E'];
  const tied = {
    ownerUid: 'owner', gameSlug: 'concordia', playerNames: names, playerIds: ids,
    scoringMode: 'manual', totals: [27, 34, 34, 34, 34],
    concordiaHolder: 1, praefectusHolder: 0, winnerIndex: 4, winnerName: 'E', winnerPlayerId: ids[4],
    createdAt: serverTimestamp(), completedAt: serverTimestamp(),
  };
  const tieScores = names.map((_, i) => ({ ...manual(), vesta: i >= 2 ? 11 : 4 }));
  const tieRef = doc(db, 'users', 'owner', 'games', 'five-saved-tie');
  await save(tieRef, tied, tieScores);
  await denied(save(doc(db, 'users', 'owner', 'games', 'wrong-tie'),
    { ...tied, winnerIndex: 2, winnerName: 'C', winnerPlayerId: ids[2] }, tieScores));
  await denied(save(doc(db, 'users', 'owner', 'games', 'duplicate-player'),
    { ...tied, playerIds: [ids[0], ids[1], ids[2], ids[3], ids[0]], winnerPlayerId: ids[0] }, tieScores));
  await denied(save(doc(db, 'users', 'owner', 'games', 'missing-player'),
    { ...tied, playerIds: [ids[0], ids[1], ids[2], ids[3], 'missing'], winnerPlayerId: 'missing' }, tieScores));
  await denied(save(doc(db, 'users', 'owner', 'games', 'bad-score'), tied,
    [{ ...tieScores[0], vesta: -1 }, ...tieScores.slice(1)]));
  await denied(updateDoc(doc(tieRef, 'scores', '0'), { baseTotal: 100 }));
  await denied(setDoc(doc(tieRef, 'scores', '5'), { score: manual(), index: 5, baseTotal: 27 }));
  await denied(setDoc(doc(db, 'users', 'owner', 'games', 'orphan', 'scores', '0'),
    { score: manual(), index: 0, baseTotal: 27 }));
  await deleteDoc(tieRef);
  await denied(setDoc(tieRef, tied));
  console.log('Concordia rules: both formats, 2–5 players and denial checks passed.');
} finally {
  await deleteApp(app);
  await deleteApp(otherApp);
}
