import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import {
  connectFirestoreEmulator, doc, getDoc, getFirestore, serverTimestamp, setDoc, updateDoc, writeBatch,
} from 'firebase/firestore';

const ownerApp = initializeApp({ projectId: 'demo-burgundy', apiKey: 'demo' }, 'owner');
const otherApp = initializeApp({ projectId: 'demo-burgundy', apiKey: 'demo' }, 'other');
const db = getFirestore(ownerApp);
const otherDb = getFirestore(otherApp);
const port = Number(process.env.FIRESTORE_EMULATOR_PORT ?? 8080);
connectFirestoreEmulator(db, '127.0.0.1', port, { mockUserToken: { sub: 'owner', user_id: 'owner' } });
connectFirestoreEmulator(otherDb, '127.0.0.1', port, { mockUserToken: { sub: 'other', user_id: 'other' } });

const denied = (promise) => assert.rejects(promise, (error) => error.code === 'permission-denied');
const player = (index) => ({
  name: `Player ${index + 1}`, playerId: null, running: 100,
  finalScore: {
    unsoldGoods: 1, silverlings: 2, workers: 5, knowledge15SoldTypes: 1,
    knowledge16To23Buildings: 1, knowledge24AnimalTypes: 1, knowledge25SoldTiles: 1, knowledge26Bonuses: 1,
  },
  emptySpaces: 2, finalTurnOrder: index + 1,
});
const draft = (players) => ({
  ownerUid: 'owner', playerCount: players.length, playerIds: players.map((p) => p.playerId),
  revision: 1, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
});
const completed = (scores) => ({
  ownerUid: 'owner', gameSlug: 'castles-of-burgundy',
  playerNames: scores.map((p) => p.name), playerIds: scores.map((p) => p.playerId),
  totals: scores.map(() => 119), emptySpaces: scores.map((p) => p.emptySpaces),
  finalTurnOrders: scores.map((p) => p.finalTurnOrder), winnerIndex: scores.length - 1,
  winnerName: scores[scores.length - 1].name, winnerPlayerId: null,
  createdAt: serverTimestamp(), completedAt: serverTimestamp(),
});
const saveDraft = (ref, players, revision, overrides = {}) => {
  const batch = writeBatch(db);
  if (revision === 1) batch.set(ref, { ...draft(players), ...overrides });
  else batch.update(ref, {
    playerCount: players.length, playerIds: players.map((p) => p.playerId),
    revision, updatedAt: serverTimestamp(), ...overrides,
  });
  players.forEach((p, index) => batch.set(doc(ref, 'players', String(index)), { player: p, revision }));
  return batch.commit();
};
const saveGame = (ref, record, players) => {
  const batch = writeBatch(db);
  batch.set(ref, record);
  players.forEach((score, index) => batch.set(doc(ref, 'scores', String(index)), {
    score, index, total: 119, createdAt: serverTimestamp(),
  }));
  return batch.commit();
};

try {
  const draftRef = doc(db, 'users', 'owner', 'drafts', 'castles-of-burgundy');
  for (const count of [2, 3, 4]) {
    const players = Array.from({ length: count }, (_, index) => player(index));
    await saveDraft(draftRef, players, count - 1);
    await denied(getDoc(doc(otherDb, draftRef.path)));
    await denied(updateDoc(doc(otherDb, draftRef.path), { revision: count, updatedAt: serverTimestamp() }));
    await denied(saveDraft(draftRef, [{ ...players[0], running: -1 }, ...players.slice(1)], count));
    await denied(saveDraft(draftRef, players, count + 1));
    await denied(saveDraft(draftRef, [{ ...players[0], extra: true }, ...players.slice(1)], count));
    await denied(setDoc(doc(draftRef, 'players', '0'), { player: players[0], revision: count - 1 }));
    const record = completed(players);
    await saveGame(doc(db, 'users', 'owner', 'games', `valid-${count}`), record, players);
    await denied(getDoc(doc(otherDb, 'users', 'owner', 'games', `valid-${count}`)));
    await denied(saveGame(doc(db, 'users', 'owner', 'games', `bad-score-${count}`), { ...record, totals: players.map(() => 120) }, players));
    await denied(saveGame(doc(db, 'users', 'owner', 'games', `bad-winner-${count}`), { ...record, winnerIndex: 0, winnerName: players[0].name }, players));
    await denied(saveGame(doc(db, 'users', 'owner', 'games', `bad-order-${count}`), {
      ...record, finalTurnOrders: players.map(() => 1),
    }, players));
    await denied(saveGame(doc(db, 'users', 'owner', 'games', `missing-${count}`), record,
      [{ ...players[0], emptySpaces: null }, ...players.slice(1)]));
    await denied(setDoc(doc(db, 'users', 'other', 'games', `not-owner-${count}`), record));
  }
  const savedPlayers = Array.from({ length: 4 }, (_, index) => ({ ...player(index), playerId: `saved-${index}` }));
  for (const item of savedPlayers) {
    await setDoc(doc(db, 'users', 'owner', 'players', item.playerId), {
      ownerUid: 'owner', name: item.name, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
  }
  await saveDraft(draftRef, savedPlayers, 4);
  const savedGame = completed(savedPlayers);
  savedGame.winnerPlayerId = savedPlayers[3].playerId;
  await saveGame(doc(db, 'users', 'owner', 'games', 'four-saved'), savedGame, savedPlayers);
  await denied(saveDraft(draftRef, savedPlayers.map((p) => ({ ...p, playerId: 'saved-0' })), 5));
  await denied(saveDraft(draftRef, savedPlayers.map((p, index) => index === 3 ? { ...p, playerId: 'missing' } : p), 5));
  const completedBatch = writeBatch(db);
  const gameRef = doc(db, 'users', 'owner', 'games', 'completed-draft');
  completedBatch.set(gameRef, savedGame);
  savedPlayers.forEach((score, index) => {
    completedBatch.set(doc(gameRef, 'scores', String(index)), { score, index, total: 119, createdAt: serverTimestamp() });
    completedBatch.delete(doc(draftRef, 'players', String(index)));
  });
  completedBatch.delete(draftRef);
  await completedBatch.commit();
  assert.equal((await getDoc(draftRef)).exists(), false);
  await denied(setDoc(doc(db, 'users', 'owner', 'drafts', 'other'), draft([player(0), player(1)])));
  console.log('Castles of Burgundy rules: draft and completed formats, 2–4 players and denial checks passed.');
} finally {
  await deleteApp(ownerApp);
  await deleteApp(otherApp);
}
