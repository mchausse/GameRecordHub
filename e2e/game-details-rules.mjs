import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { connectFirestoreEmulator, doc, getDoc, getFirestore, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';

const app = initializeApp({ projectId: 'demo-game-details', apiKey: 'demo' }, 'owner');
const db = getFirestore(app);
connectFirestoreEmulator(db, '127.0.0.1', 8080, { mockUserToken: { sub: 'owner', user_id: 'owner' } });
const otherApp = initializeApp({ projectId: 'demo-game-details', apiKey: 'demo' }, 'other');
const otherDb = getFirestore(otherApp);
connectFirestoreEmulator(otherDb, '127.0.0.1', 8080, { mockUserToken: { sub: 'other', user_id: 'other' } });
const denied = (promise) => assert.rejects(promise, (error) => error.code === 'permission-denied');
const expedition = () => ({ values: [], investments: 0 });
const expeditions = () => Object.fromEntries(['yellow', 'blue', 'red', 'green', 'white', 'purple'].map((key) => [key, expedition()]));
const counts = () => ({ brick: 0, food: 0, tools: 0, wine: 0, cloth: 0 });
const input = () => ({ coins: 25, goods: counts(), houses: counts(), provinces: 0, colonists: 0,
  cards: { vesta: 2, jupiter: 0, saturnus: 0, mercurius: 0, mars: 0 }, specialists: counts() });
const manual = () => ({ vesta: 4, jupiter: 0, saturnus: 0, mercurius: 0, mars: 0, minerva: 0 });

try {
  for (const expeditionCount of [5, 6]) {
    const ref = doc(db, 'users', 'owner', 'games', `lost-${expeditionCount}`);
    const record = {
      ownerUid: 'owner', gameSlug: 'lost-cities', expeditionCount, hasDetails: true,
      playerNames: ['A', 'B'], playerIds: [null, null], roundScores: [
        { player1: -10, player2: 0 }, { player1: 0, player2: 0 }, { player1: 0, player2: 0 },
      ], totals: { player1: -10, player2: 0 }, winnerName: 'B', winnerPlayerId: null,
      createdAt: serverTimestamp(), completedAt: serverTimestamp(),
    };
    const save = (target, invalid) => {
      const batch = writeBatch(db);
      batch.set(target, record);
      for (let index = 0; index < 6; index++) {
        const entries = expeditions();
        if (index === 0) entries.yellow.values = invalid ? [10, 10] : [10];
        batch.set(doc(target, 'details', String(index)), { index, expeditions: entries });
      }
      return batch.commit();
    };
    await save(ref, false);
    await denied(getDoc(doc(otherDb, ref.path, 'details', '0')));
    await denied(updateDoc(doc(ref, 'details', '0'), { index: 1 }));
    await denied(save(doc(db, 'users', 'owner', 'games', `invalid-lost-${expeditionCount}`), true));
    const incomplete = writeBatch(db);
    incomplete.set(doc(db, 'users', 'owner', 'games', `missing-${expeditionCount}`), record);
    await denied(incomplete.commit());
  }
  for (const count of [2, 3, 4, 5]) {
    const names = Array.from({ length: count }, (_, index) => `Player ${index + 1}`);
    const ref = doc(db, 'users', 'owner', 'games', `concordia-${count}`);
    const record = {
      ownerUid: 'owner', gameSlug: 'concordia', playerNames: names, playerIds: names.map(() => null),
      scoringMode: 'calculated', hasInputs: true, totals: names.map((_, index) => index === 0 ? 11 : 4),
      concordiaHolder: 0, praefectusHolder: 0, winnerIndex: 0, winnerName: names[0], winnerPlayerId: null,
      createdAt: serverTimestamp(), completedAt: serverTimestamp(),
    };
    const save = (target, invalid) => {
      const batch = writeBatch(db);
      batch.set(target, record);
      names.forEach((_, index) => batch.set(doc(target, 'scores', String(index)), {
        index, score: manual(), baseTotal: 4,
        createdAt: serverTimestamp(),
      }));
      names.forEach((_, index) => batch.set(doc(target, 'inputs', String(index)), {
        index, input: { ...input(), coins: invalid && index === 0 ? 45 : 25 },
      }));
      return batch.commit();
    };
    await save(ref, false);
    await denied(getDoc(doc(otherDb, ref.path, 'scores', '0')));
    await denied(save(doc(db, 'users', 'owner', 'games', `invalid-concordia-${count}`), true));
  }
  const complexRef = doc(db, 'users', 'owner', 'games', 'concordia-complex');
  const complexInput = {
    coins: 25, goods: { brick: 2, food: 1, tools: 1, wine: 1, cloth: 1 },
    houses: { brick: 2, food: 1, tools: 1, wine: 1, cloth: 1 },
    provinces: 3, colonists: 4, cards: { vesta: 2, jupiter: 1, saturnus: 2, mercurius: 3, mars: 4 },
    specialists: { brick: 2, food: 3, tools: 4, wine: 5, cloth: 6 },
  };
  const complexScore = { vesta: 10, jupiter: 4, saturnus: 6, mercurius: 30, mars: 32, minerva: 22 };
  const complexBatch = writeBatch(db);
  complexBatch.set(complexRef, {
    ownerUid: 'owner', gameSlug: 'concordia', playerNames: ['A', 'B'], playerIds: [null, null],
    scoringMode: 'calculated', hasInputs: true, totals: [111, 4], concordiaHolder: 0,
    praefectusHolder: 0, winnerIndex: 0, winnerName: 'A', winnerPlayerId: null,
    createdAt: serverTimestamp(), completedAt: serverTimestamp(),
  });
  complexBatch.set(doc(complexRef, 'scores', '0'), { index: 0, score: complexScore, baseTotal: 104, createdAt: serverTimestamp() });
  complexBatch.set(doc(complexRef, 'inputs', '0'), { index: 0, input: complexInput });
  complexBatch.set(doc(complexRef, 'scores', '1'), { index: 1, score: manual(), baseTotal: 4, createdAt: serverTimestamp() });
  complexBatch.set(doc(complexRef, 'inputs', '1'), { index: 1, input: input() });
  await complexBatch.commit();
  const names = ['A', 'B', 'C', 'D', 'E'];
  const ids = names.map((name) => `saved-${name}`);
  for (const [index, id] of ids.entries()) {
    await setDoc(doc(db, 'users', 'owner', 'players', id), {
      ownerUid: 'owner', name: names[index], createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
  }
  const ref = doc(db, 'users', 'owner', 'games', 'five-saved-players');
  const batch = writeBatch(db);
  batch.set(ref, {
    ownerUid: 'owner', gameSlug: 'concordia', playerNames: names, playerIds: ids,
    scoringMode: 'calculated', hasInputs: true, totals: [11, 4, 4, 4, 4],
    concordiaHolder: 0, praefectusHolder: 0, winnerIndex: 0, winnerName: 'A', winnerPlayerId: ids[0],
    createdAt: serverTimestamp(), completedAt: serverTimestamp(),
  });
  names.forEach((_, index) => {
    batch.set(doc(ref, 'scores', String(index)), { index, score: manual(), baseTotal: 4, createdAt: serverTimestamp() });
    batch.set(doc(ref, 'inputs', String(index)), { index, input: input() });
  });
  await batch.commit();
  // Every player tied is the most expensive game for the rules' 1000-expression limit.
  const tied = {
    ownerUid: 'owner', gameSlug: 'concordia', playerNames: names, playerIds: ids,
    scoringMode: 'calculated', hasInputs: true, totals: names.map(() => 11),
    concordiaHolder: 0, praefectusHolder: 2, winnerIndex: 2, winnerName: 'C', winnerPlayerId: ids[2],
    createdAt: serverTimestamp(), completedAt: serverTimestamp(),
  };
  const saveTied = (id, changes = {}, coins = 110) => {
    const target = doc(db, 'users', 'owner', 'games', id);
    const tiedBatch = writeBatch(db);
    tiedBatch.set(target, { ...tied, ...changes });
    names.forEach((_, index) => {
      const vesta = index === 0 ? 4 : 11;
      tiedBatch.set(doc(target, 'scores', String(index)), {
        index, score: { ...manual(), vesta }, baseTotal: vesta, createdAt: serverTimestamp(),
      });
      tiedBatch.set(doc(target, 'inputs', String(index)), { index, input: index === 0 ? input()
        : { ...input(), coins: index === 4 ? coins : 110, cards: { ...input().cards, vesta: 1 } } });
    });
    return tiedBatch.commit();
  };
  await saveTied('five-tied');
  for (const winnerIndex of [0, 1, 3, 4]) {
    await denied(saveTied(`wrong-tie-${winnerIndex}`,
      { winnerIndex, winnerName: names[winnerIndex], winnerPlayerId: ids[winnerIndex] }));
  }
  await denied(saveTied('wrong-total', { totals: [11, 11, 11, 11, 10] }));
  await denied(saveTied('wrong-input', {}, 120));
  console.log('Game details rules: both Lost Cities editions, 2–5 Concordia players and denial checks passed.');
} finally {
  await deleteApp(app);
  await deleteApp(otherApp);
}
