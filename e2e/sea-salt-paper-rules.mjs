import assert from 'node:assert/strict';
import { deleteApp, initializeApp } from 'firebase/app';
import { addDoc, collection, connectFirestoreEmulator, doc, getDoc, getFirestore, serverTimestamp, setDoc, setLogLevel } from 'firebase/firestore';

setLogLevel('silent');
const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080').split(':');
const app = initializeApp({ projectId: 'demo-sea-salt-paper', apiKey: 'demo' }, 'owner');
const db = getFirestore(app);
connectFirestoreEmulator(db, host, Number(port), { mockUserToken: { sub: 'owner', user_id: 'owner' } });
const games = collection(db, 'users', 'owner', 'games');
const denied = (record, message) => assert.rejects(addDoc(games, record), (error) => error.code === 'permission-denied', message);

/** Scores are rows of one number per player, as in the app. */
const game = (rows, saved, winner, change = {}) => {
  const seats = rows[0].map((_, seat) => seat);
  const playerNames = seats.map((seat) => `Player ${seat + 1}`);
  const playerIds = seats.map((seat) => saved ? `player-${seat}` : null);
  return {
    ownerUid: 'owner', gameSlug: 'sea-salt-paper', playerNames, playerIds,
    roundScores: rows.map((scores) => ({ scores })),
    totals: seats.map((seat) => rows.reduce((sum, row) => sum + row[seat], 0)),
    targetScore: { 2: 40, 3: 35, 4: 30 }[seats.length],
    winnerName: winner === null ? 'Tie' : playerNames[winner], winnerPlayerId: winner === null ? null : playerIds[winner],
    createdAt: serverTimestamp(), completedAt: serverTimestamp(), ...change,
  };
};

try {
  for (let seat = 0; seat < 4; seat++) {
    await setDoc(doc(db, 'users', 'owner', 'players', `player-${seat}`), {
      ownerUid: 'owner', name: `Player ${seat + 1}`, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
  }

  // Every table and length the app allows, including the last seat winning: a long game must stay
  // below Firestore's limit of 1000 expressions per request.
  const refused = [];
  const saves = [];
  for (const count of [2, 3, 4]) {
    for (let rounds = 1; rounds <= 20; rounds++) {
      for (const saved of [false, true]) {
        for (const winner of [0, count - 1, null]) {
          const rows = Array.from({ length: rounds }, () => Array.from({ length: count }, (_, seat) => winner === null || seat === winner ? 40 : 2));
          const record = game(rows, saved, winner);
          saves.push(addDoc(games, record).then(async (reference) => {
            assert.deepEqual((await getDoc(reference)).data().roundScores, record.roundScores);
          }, (error) => refused.push(`${count} players, ${rounds} rounds, ${saved ? 'saved' : 'temporary'}, winner ${winner}: ${error.code}`)));
        }
      }
    }
  }
  await Promise.all(saves);
  assert.deepEqual(refused, []);

  // A game that was refused although nothing was wrong with it.
  const rows = [[9, 7, 3], [2, 4, 8], [3, 19, 2], [4, 2, 8], [9, 7, 7]];
  await addDoc(games, game(rows, true, 1));

  const scores = (row) => ({ roundScores: [...rows.slice(1).map((entry) => ({ scores: entry })), row] });
  for (const [label, change] of Object.entries({
    'negative score': scores({ scores: [9, 7, -3] }),
    'score too high': scores({ scores: [9, 7, 2001] }),
    'text score': scores({ scores: [9, 7, 'x'] }),
    'several scores in one text': scores({ scores: [9, 7, '3,4'] }),
    'missing score': scores({ scores: [9, 7] }),
    'extra score': scores({ scores: [9, 7, 3, 1] }),
    'empty score': scores({ scores: [9, 7, null] }),
    'extra field': scores({ scores: [9, 7, 3], note: 'x' }),
    'round is not a map': scores('9,7,3'),
    'scores are text': scores({ scores: '973' }),
    'no rounds': { roundScores: [] },
    'too many rounds': { roundScores: Array.from({ length: 21 }, () => ({ scores: [9, 7, 3] })) },
    'bad round 20': { roundScores: Array.from({ length: 20 }, (_, i) => ({ scores: [9, 7, i === 19 ? -1 : 3] })) },
    'target not reached': { totals: [27, 34, 28] },
    'wrong target': { targetScore: 30 },
    'wrong winner id': { winnerPlayerId: 'player-0' },
    'unknown winner': { winnerName: 'Someone' },
    'unknown player': { playerIds: ['player-0', 'player-1', 'player-9'] },
    'same player twice': { playerIds: ['player-0', 'player-1', 'player-1'] },
    'another owner': { ownerUid: 'other' },
  })) await denied(game(rows, true, 1, change), label);
  console.log('Sea Salt & Paper rules: all checks passed');
} finally {
  await deleteApp(app);
}
