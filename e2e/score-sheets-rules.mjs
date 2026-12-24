import assert from 'node:assert/strict';
import { deleteApp, initializeApp } from 'firebase/app';
import { collection, connectFirestoreEmulator, doc, getDoc, getDocs, getFirestore, serverTimestamp, setDoc, setLogLevel, Timestamp, updateDoc, writeBatch } from 'firebase/firestore';

setLogLevel('silent');
const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080').split(':');
const app = initializeApp({ projectId: 'demo-score-sheets', apiKey: 'demo' }, 'owner');
const db = getFirestore(app);
connectFirestoreEmulator(db, host, Number(port), { mockUserToken: { sub: 'owner', user_id: 'owner' } });
const otherApp = initializeApp({ projectId: 'demo-score-sheets', apiKey: 'demo' }, 'other');
const other = getFirestore(otherApp);
connectFirestoreEmulator(other, host, Number(port), { mockUserToken: { sub: 'other', user_id: 'other' } });
const guestApp = initializeApp({ projectId: 'demo-score-sheets', apiKey: 'demo' }, 'guest');
const guest = getFirestore(guestApp);
connectFirestoreEmulator(guest, host, Number(port));
const denied = (promise) => assert.rejects(promise, (error) => error.code === 'permission-denied');
const ref = (id) => doc(db, 'users', 'owner', 'games', id);
const save = (id, record, scores) => {
  const batch = writeBatch(db);
  const game = ref(id);
  batch.set(game, record);
  scores.forEach((score, index) => batch.set(doc(game, 'scores', String(index)), {
    score, index, total: record.totals[index], createdAt: serverTimestamp(),
  }));
  return batch.commit();
};
const configs = [
  { slug: 'azul', min: 2, max: 4, length: 4 },
  { slug: 'harmonies', min: 1, max: 4, length: 6 },
  { slug: 'wingspan', min: 1, max: 5, length: 6 },
];

try {
  for (let i = 0; i < 5; i++) {
    await setDoc(doc(db, 'users', 'owner', 'players', `player-${i}`), {
      ownerUid: 'owner', name: `Player ${i + 1}`, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
  }
  for (const { slug, min, max, length } of configs) {
    for (let count = min; count <= max; count++) {
      for (const format of ['temporary', 'saved', 'mixed']) {
        const playerNames = Array.from({ length: count }, (_, i) => `Player ${i + 1}`);
        const playerIds = playerNames.map((_, i) => format === 'saved' || (format === 'mixed' && i % 2 === 0) ? `player-${i}` : null);
        const scores = playerNames.map((_, i) => ({ values: Array.from({ length }, (_, field) => field === 0 ? i + 1 : 0), tieBreak: 0 }));
        const record = {
          ownerUid: 'owner', gameSlug: slug, playerNames, playerIds, tieBreaks: scores.map((score) => score.tieBreak),
          totals: playerNames.map((_, i) => i + 1), leaderIndex: count - 1, winnerIndex: count === 1 ? null : count - 1,
          winnerName: count === 1 ? 'Solo' : playerNames[count - 1],
          winnerPlayerId: count === 1 ? null : playerIds[count - 1],
          createdAt: serverTimestamp(), completedAt: serverTimestamp(),
        };
        const id = `${slug}-${count}-${format}`;
        await save(id, record, scores);
        assert.deepEqual((await getDoc(doc(ref(id), 'scores', '0'))).data().score, scores[0]);
        // Harmonies can keep what its landscape points were calculated from.
        const calculated = scores.map((score) => ({ ...score, inputs: Array(16).fill(1) }));
        await (slug === 'harmonies' ? save(`${id}-calculated`, record, calculated) : denied(save(`${id}-calculated`, record, calculated)));
        await denied(save(`${id}-inputs`, record, scores.map((score) => ({ ...score, inputs: ['x', ...Array(15).fill(1)] }))));
        await denied(getDoc(doc(other, ref(id).path)));
        await denied(updateDoc(ref(id), { winnerName: 'tampered' }));
        await denied(save(`${id}-extra`, { ...record, extra: true }, scores));
        await denied(save(`${id}-total`, { ...record, totals: playerNames.map(() => 999) }, scores));
        await denied(save(`${id}-owner`, { ...record, ownerUid: 'other' }, scores));
        if (format === 'temporary') {
          await denied(save(`${id}-timestamp`, { ...record, createdAt: Timestamp.fromMillis(0) }, scores));
          await denied(setDoc(ref(`${id}-missing-scores`), record));
          const invalid = scores.map((score, index) => index === 0
            ? { ...score, values: [0.5, ...score.values.slice(1)] } : score);
          await denied(save(`${id}-fraction`, record, invalid));
        }
        for (let i = 0; i < count; i++) {
          const invalid = scores.map((score, index) => index === i ? { ...score, values: [-1, ...score.values.slice(1)] } : score);
          await denied(save(`${id}-invalid-${i}`, record, invalid));
        }
        if (count > 1) {
          await denied(save(`${id}-winner`, { ...record, winnerIndex: 0, winnerName: playerNames[0], winnerPlayerId: playerIds[0] }, scores));
          const tiedScores = scores.map(() => ({ values: Array(length).fill(0), tieBreak: 0 }));
          const tie = { ...record, totals: playerNames.map(() => 0), winnerIndex: null, winnerName: 'Tie', winnerPlayerId: null };
          await save(`${id}-tie`, tie, tiedScores);
          await denied(save(`${id}-false-tie`, { ...record, winnerIndex: null, winnerName: 'Tie', winnerPlayerId: null }, scores));
          if (format === 'saved') {
            const duplicateIds = playerIds.map(() => playerIds[0]);
            await denied(save(`${id}-duplicate`, { ...record, playerIds: duplicateIds }, scores));
          }
          if (format === 'temporary') {
            const tiedTotals = scores.map((score, index) => ({
              values: slug === 'azul' ? [index === 0 ? 8 : 10, index === 0 ? 1 : 0, 0, 0]
                : [10, ...Array(length - 1).fill(0)],
              tieBreak: index === 0 ? 1 : 0,
            }));
            const tiebreakWinner = {
              ...record, tieBreaks: tiedTotals.map((score) => score.tieBreak), totals: playerNames.map(() => 10),
              leaderIndex: 0, winnerIndex: 0, winnerName: playerNames[0], winnerPlayerId: playerIds[0],
            };
            await save(`${id}-tiebreak`, tiebreakWinner, tiedTotals);
            await denied(save(`${id}-wrong-tiebreak`, {
              ...tiebreakWinner, leaderIndex: 1, winnerIndex: 1,
              winnerName: playerNames[1], winnerPlayerId: playerIds[1],
            }, tiedTotals));
          }
        }
      }
    }
  }
  await denied(getDocs(collection(guest, 'users', 'owner', 'games')));
  assert.ok(!(await getDocs(collection(db, 'users', 'owner', 'games'))).empty);
  console.log('Score sheet rules passed for all supported counts and player formats.');
} finally {
  await deleteApp(app);
  await deleteApp(otherApp);
  await deleteApp(guestApp);
}
