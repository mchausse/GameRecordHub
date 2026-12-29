import assert from 'node:assert/strict';
import { deleteApp, initializeApp } from 'firebase/app';
import { addDoc, collection, connectFirestoreEmulator, doc, getDoc, getFirestore, serverTimestamp, setDoc, setLogLevel, updateDoc, writeBatch } from 'firebase/firestore';

setLogLevel('silent');
const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080').split(':');
const app = initializeApp({ projectId: 'demo-more-games', apiKey: 'demo' }, 'owner');
const db = getFirestore(app);
connectFirestoreEmulator(db, host, Number(port), { mockUserToken: { sub: 'owner', user_id: 'owner' } });
const otherApp = initializeApp({ projectId: 'demo-more-games', apiKey: 'demo' }, 'other');
const other = getFirestore(otherApp);
connectFirestoreEmulator(other, host, Number(port), { mockUserToken: { sub: 'other', user_id: 'other' } });
const denied = (promise, message) => assert.rejects(promise, (error) => error.code === 'permission-denied', message);
const games = collection(db, 'users', 'owner', 'games');
const times = () => ({ createdAt: serverTimestamp(), completedAt: serverTimestamp() });
const people = (count, saved) => ({
  playerNames: Array.from({ length: count }, (_, i) => `Player ${i + 1}`),
  playerIds: Array.from({ length: count }, (_, i) => saved ? `player-${i}` : null),
});

function save(record, scores, totals = record.totals) {
  const batch = writeBatch(db);
  const game = doc(games);
  batch.set(game, record);
  scores.forEach((score, index) => batch.set(doc(game, 'scores', String(index)), {
    score, index, total: totals[index], createdAt: serverTimestamp(),
  }));
  return batch.commit().then(() => game);
}

// The first player wins; everyone else has the second entry.
const sheets = [
  { slug: 'targi', min: 2, max: 2, best: [[12, 18, 3, 1, 2, 2, 5], 41, 205], rest: [[1, 0, 0, 0, 0, 0, 0], 1, 0], broken: [12, 18, 3, 2, 2, 2, 5] },
  { slug: 'its-a-wonderful-world', min: 1, max: 5, best: [[14, 20, 5, 2, 4, 1, 15], 57, 15009], rest: [[1, 0, 0, 0, 0, 0, 3], 1, 3000], broken: [14, 20, 5, 2, 4, 1000, 15] },
  { slug: 'hansa-teutonica', min: 2, max: 5, best: [[22, 3, 5, 4, 9, 6, 3, 1], 75, 3018], rest: [[1, 0, 0, 0, 0, 0, 1, 0], 1, 4000], broken: [22, 3, 5, 4, 9, 6, 0, 1] },
  { slug: 'zenith', min: 2, max: 2, best: [[3, 0, 0, 0, 0], 3, 1], rest: [[0, 2, 2, 0, 0], 4, 0], broken: [4, 0, 0, 0, 0] },
  { slug: 'catan-duel', min: 2, max: 2, best: [[2, 2, 1, 1, 0, 1], 8, 1], rest: [[2, 0, 0, 0, 0, 0], 2, 0], broken: [2, 2, 1, 2, 0, 1] },
  { slug: 'catan', min: 3, max: 6, best: [[2, 2, 1, 1, 1, 1], 11, 1], rest: [[2, 0, 0, 0, 0, 0], 2, 0], broken: [6, 2, 1, 1, 1, 1] },
  { slug: 'mlem', min: 2, max: 5, best: [[12, 20, 14, 2, 3, 3, 4], 73, 0], rest: [[1, 0, 0, 0, 0, 0, 0], 1, 0], broken: [12, 20, 14, 5, 3, 3, 4] },
  { slug: 'dice-hospital', min: 1, max: 4, best: [[60, 4, 3, 2, 7], 58, 1007], rest: [[0, 0, 3, 0, 0], -6, 1200], broken: [60, 4, 3, 13, 7] },
  { slug: 'ticket-to-ride', min: 2, max: 5, best: [[60, 40, 8, 1, 4], 102, 9], rest: [[0, 0, 8, 0, 0], -8, 0], broken: [60, 40, 8, 2, 4] },
  { slug: 'carcassonne', min: 2, max: 5, best: [[60, 4, 5, 6, 3], 84, 0], rest: [[1, 0, 0, 0, 0], 1, 0], broken: [60, 4, 5, 6, 100] },
  { slug: 'terraforming-mars', min: 1, max: 5, best: [[35, 2, 7, 5, 8, 20, 12], 85, 12], rest: [[20, 0, 0, 0, 0, 0, 0], 20, 0], broken: [35, 4, 7, 5, 8, 20, 12] },
  { slug: 'ark-nova', min: 1, max: 4, best: [[79, 18, 3], 9, 3], rest: [[72, 16, 5], -4, 5], broken: [79, 100, 3] },
  { slug: 'dune-imperium-uprising', min: 1, max: 4, best: [[10, 1, 2, 3, 4, 1], 10, 2040609], rest: [[9, 99, 99, 99, 99, 0], 9, 199999998], broken: [10, 1, 2, 3, 4, 2] },
  { slug: 'everdell', min: 1, max: 4, best: [[30, 5, 8, 4, 9, 3, 2], 56, 3002], rest: [[1, 0, 0, 0, 0, 0, 0], 1, 0], broken: [30, 5, 8, 100, 9, 3, 2] },
  { slug: '7-wonders', min: 3, max: 7, best: [[9, 2, 8, 10, 12, 4, 6, 9, 8, 3], 216, 8], rest: [[0, 6, 2, 0, 0, 0, 0, 0, 0, 0], -6, 2], broken: [9, 2, 8, 10, 12, 4, 6, 21, 8, 3] },
  { slug: '7-wonders-duel', min: 2, max: 2, best: [[12, 6, 4, 5, 9, 7, 5, 10, 0], 51, 12], rest: [[1, 0, 0, 0, 0, 0, 0, 0, 0], 1, 1], broken: [12, 6, 4, 5, 9, 7, 3, 10, 0] },
  { slug: 'agricola', min: 1, max: 4, best: [[5, 3, 8, 2, 4, 3, 1, 2, 2, 0, 5, 5, 6, 0, 4], 49, 4], rest: [[0, 0, 0, 0, 0, 0, 0, 13, 0, 0, 0, 2, 0, 3, 0], -23, 0], broken: [5, 3, 8, 2, 4, 3, 1, 2, 2, 1, 5, 5, 6, 0, 4] },
  { slug: 'scythe', min: 1, max: 5, best: [[13, 6, 9, 7, 5, 20, 9, 12], 100, 91213007096], rest: [[6, 1, 2, 3, 0, 4, 1, 0], 12, 10006003021], broken: [19, 6, 9, 7, 5, 20, 9, 12] },
  { slug: 'cascadia', min: 1, max: 4, inputs: 46, best: [[27, 13, 25, 26, 5, 8, 7, 6, 5, 4, 15, 3], 144, 3], rest: [[1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 1, 0], broken: [27, 13, 25, 26, 5, 8, 7, 6, 5, 4, 16, 3] },
  { slug: 'sushi-go', min: 2, max: 5, inputs: 30, best: [[20, 18, 25, 4, 6], 69, 4], rest: [[1, 0, 0, 0, -6], -5, 0], broken: [20, 18, 25, 4, -4] },
  { slug: 'fantasy-realms', min: 2, max: 6, inputs: 13, required: true, best: [[80, 150, 8], 222, 0], rest: [[20, 0, 60], -40, 0], broken: [80, 150, 1000] },
  { slug: 'splendor', min: 2, max: 4, best: [[12, 1, 14], 15, 76], rest: [[14, 0, 90], 14, 0], broken: [9, 6, 14] },
  { slug: 'splendor-duel', min: 2, max: 2, best: [[12, 10, 5], 12, 1], rest: [[19, 9, 9], 19, 0], broken: [12, 10, 13] },
  { slug: 'kingdomino', min: 2, max: 4, inputs: 36, best: [[24, 12, 0, 8, 6, 3, 15, 9, 11], 68, 911], rest: [[1, 0, 0, 0, 0, 0, 0, 48, 0], 1, 4800], broken: [24, 12, 0, 8, 6, 9, 9, 9, 11] },
  { slug: 'qwixx', min: 2, max: 5, best: [[12, 5, 3, 1, 1], 95, 0], rest: [[0, 0, 0, 0, 4], -20, 0], broken: [13, 5, 3, 1, 1] },
  { slug: 'yahtzee', min: 1, max: 6, best: [[3, 6, 9, 12, 15, 18, 35, 20, 24, 1, 1, 1, 1, 2, 30], 517, 0], rest: [[3, 6, 9, 12, 15, 12, 0, 0, 0, 0, 0, 0, 0, 0, 5], 62, 0], broken: [3, 6, 9, 12, 15, 18, 0, 20, 24, 1, 1, 1, 1, 2, 30] },
  { slug: 'patchwork', min: 2, max: 2, best: [[20, 1, 5, 1], 17, 1], rest: [[3, 0, 81, 0], -159, 0], broken: [20, 1, 82, 1] },
  { slug: 'forest-shuffle', min: 2, max: 5, inputs: 76, best: [[80, 45, 30, 120, 14], 289, 0], rest: [[1, 0, 0, 0, 0], 1, 0], broken: [80, 45, 30, 120, 200] },
  { slug: 'calico', min: 1, max: 4, best: [[30, 2, 1, 1, 1, 1, 5], 83, 605], rest: [[1, 0, 0, 0, 0, 0, 0], 1, 0], broken: [30, 23, 1, 1, 1, 1, 5] },
  { slug: 'point-salad', min: 2, max: 6, best: [[50, 14, 10, 1], 74, 1], rest: [[-16, 0, 0, 6], -16, 6], broken: [50, 14, 10, 7] },
  { slug: 'faraway', min: 2, max: 6, best: [[10, 12, 8, 9, 0, 14, 4, 24, 11, 3], 92, 96], rest: [[1, 0, 0, 0, 0, 0, 0, 0, 0, 0], 1, 99], broken: [10, 12, 8, 100, 0, 14, 4, 24, 11, 3] },
  { slug: 'great-western-trail', min: 2, max: 4, best: [[23, 8, 12, 6, 9, 20, 7, 3, 2, 1, 1], 82, 0], rest: [[4, 0, -6, 0, 0, 0, -9, 0, 0, 0, 0], -15, 0], broken: [23, 8, 12, 6, 9, 20, 7, 3, 7, 1, 1] },
  { slug: 'lost-ruins-of-arnak', min: 1, max: 4, best: [[18, 11, 4, 3, 3, 14, 2, 1, 2], 69, 3018], rest: [[1, 0, 0, 0, 0, 0, 9, 1, 0], -10, 1], broken: [18, 11, 4, 3, 3, 14, 2, 1, 5] },
  { slug: 'brass-birmingham', min: 2, max: 4, best: [[12, 24, 30, 61, 5, 17, 42], 132, 27042], rest: [[0, 0, 0, 0, -9, -10, 0], -9, 0], broken: [12, 24, 30, 61, 5, 31, 42] },
  { slug: 'viticulture', min: 1, max: 6, best: [[22, 5, 9, 11], 22, 5009011], rest: [[-5, 999, 999, 999], -5, 999999999], broken: [-6, 5, 9, 11] },
  { slug: 'earth', min: 1, max: 5, best: [[60, 5, 22, 30, 41, 15, 12, 17, 8, 3, 25], 202, 803025030022], rest: [[0, -4, 0, 0, 0, 0, 0, 0, 0, 0, 0], -4, 0], broken: [60, 5, 200, 30, 41, 15, 12, 17, 8, 3, 25] },
  { slug: 'sushi-go-party', min: 2, max: 8, best: [[34, 28, 41, 12, 4], 115, 4], rest: [[-7, 0, 3, -6, 0], -10, 0], broken: [34, 28, 41, 37, 4] },
  { slug: 'seti', min: 1, max: 4, best: [[120, 14, 22, 9], 165, 0], rest: [[40, 0, 0, 0], 40, 0], broken: [120, 14, 200, 9] },
];

function sheetRecord(sheet, count, saved) {
  const entries = Array.from({ length: count }, (_, i) => i === 0 ? sheet.best : sheet.rest);
  const { playerNames, playerIds } = people(count, saved);
  return {
    scores: entries.map(([values, , tieBreak]) => ({ values, tieBreak, ...(sheet.inputs ? { inputs: Array.from({ length: sheet.inputs }, (_, i) => i % 23) } : {}) })),
    record: {
      ownerUid: 'owner', gameSlug: sheet.slug, playerNames, playerIds,
      totals: entries.map(([, total]) => total), tieBreaks: entries.map(([, , tieBreak]) => tieBreak),
      leaderIndex: 0, winnerIndex: count === 1 ? null : 0, winnerName: count === 1 ? 'Solo' : playerNames[0],
      winnerPlayerId: count === 1 ? null : playerIds[0], ...times(),
    },
  };
}

function roundRecord(slug, count, saved, rounds) {
  const { playerNames, playerIds } = people(count, saved);
  const skyjo = slug === 'skyjo';
  const totals = playerNames.map((_, i) => skyjo ? 100 + i : 50 - i);
  return {
    ownerUid: 'owner', gameSlug: slug, playerNames, playerIds, totals,
    roundScores: Array.from({ length: rounds }, () => playerNames.map((_, i) => skyjo ? i * 20 - 2 : i)).flat(),
    roundEnders: skyjo ? Array(rounds).fill(count - 1) : [],
    winnerIndex: 0, winnerName: playerNames[0], winnerPlayerId: playerIds[0], ...times(),
  };
}

try {
  for (let i = 0; i < 10; i++) {
    await setDoc(doc(db, 'users', 'owner', 'players', `player-${i}`), {
      ownerUid: 'owner', name: `Player ${i + 1}`, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
  }

  for (const sheet of sheets) {
    for (let count = sheet.min; count <= sheet.max; count++) {
      for (const saved of [false, true]) {
        const { record, scores } = sheetRecord(sheet, count, saved);
        const label = `${sheet.slug}, ${count} players, ${saved ? 'saved' : 'temporary'}`;
        const reference = await save(record, scores).catch((error) => assert.fail(`${label}: ${error.message}`));
        assert.deepEqual((await getDoc(doc(reference, 'scores', '0'))).data().score, scores[0]);
        await denied(getDoc(doc(other, reference.path)), label);
        await denied(updateDoc(reference, { winnerName: 'tampered' }), label);
        await denied(save({ ...record, totals: record.totals.map((total) => total + 1) }, scores), `${label}: wrong total`);
        await denied(save({ ...record, tieBreaks: record.tieBreaks.map((tie) => tie + 1) },
          scores.map((score) => ({ ...score, tieBreak: score.tieBreak + 1 }))), `${label}: wrong tie-break`);
        await denied(save(record, scores.map((score, i) => i === 0 ? { ...score, values: sheet.broken } : score)), `${label}: invalid values`);
        if (sheet.inputs) {
          const inputs = (change) => scores.map((score, i) => i === 0 ? { ...score, inputs: change(score.inputs) } : score);
          const without = scores.map(({ values, tieBreak }) => ({ values, tieBreak }));
          await (sheet.required ? denied(save(record, without), `${label}: no inputs`) : save(record, without));
          await denied(save(record, inputs((list) => list.slice(1))), `${label}: short inputs`);
          await denied(save(record, inputs((list) => [-1, ...list.slice(1)])), `${label}: negative input`);
        } else {
          await denied(save(record, scores.map((score) => ({ ...score, inputs: [1] }))), `${label}: unexpected inputs`);
        }
        const last = count - 1;
        const change = (list) => list.map((value, i) => i === last ? value - 1 : value);
        await denied(save({ ...record, totals: change(record.totals) }, scores, record.totals), `${label}: last total differs from its score`);
        await denied(save({ ...record, tieBreaks: change(record.tieBreaks) }, scores), `${label}: last tie-break differs from its score`);
        await denied(save(record, scores.slice(0, -1)), `${label}: missing score`);
        if (count > 1) {
          await denied(save({ ...record, leaderIndex: 1, winnerIndex: 1, winnerName: record.playerNames[1], winnerPlayerId: record.playerIds[1] }, scores), `${label}: wrong winner`);
          await denied(save({ ...record, winnerIndex: null, winnerName: 'Tie', winnerPlayerId: null }, scores), `${label}: false tie`);
        }
      }
    }
    if (!['zenith', 'splendor-duel'].includes(sheet.slug)) {
      const { record, scores } = sheetRecord({ ...sheet, rest: sheet.best }, sheet.max, true);
      const tie = { ...record, winnerIndex: null, winnerName: 'Tie', winnerPlayerId: null };
      await save(tie, scores).catch((error) => assert.fail(`${sheet.slug}: full table tied: ${error.message}`));
      await denied(save(record, scores), `${sheet.slug}: tied winner`);
    }
    for (const count of [sheet.min - 1, sheet.max + 1].filter((value) => value > 0)) {
      const { record, scores } = sheetRecord(sheet, count, false);
      await denied(save(record, scores), `${sheet.slug}: ${count} players`);
    }
  }

  // Full 7 Wonders sheets with saved players once exceeded the limit of 1000 expressions.
  const wonders = [[[1, 6, 8, 3, 0, 3, 9, 3, 8, 9], 187, 8], [[2, 9, 4, 6, 4, 7, 5, 6, 0, 4], 68, 4], [[3, 4, 6, 8, 4, 8, 4, 7, 5, 4], 143, 6]];
  const reported = sheetRecord({ slug: '7-wonders', best: wonders[0], rest: wonders[1] }, 3, true);
  await save({ ...reported.record, totals: wonders.map(([, total]) => total), tieBreaks: wonders.map(([, , tie]) => tie) },
    wonders.map(([values, , tieBreak]) => ({ values, tieBreak })));

  // A 7 Wonders Duel supremacy wins with fewer points, and never ends in a tie.
  const duel = sheets.find(({ slug }) => slug === '7-wonders-duel');
  const supremacy = [[1, 0, 0, 0, 0, 0, 0, 0, 1], 1, 1001];
  const outright = sheetRecord({ ...duel, best: supremacy, rest: duel.best }, 2, true);
  await save(outright.record, outright.scores);
  await denied(save({ ...outright.record, leaderIndex: 1, winnerIndex: 1, winnerName: 'Player 2', winnerPlayerId: 'player-1' }, outright.scores), 'supremacy: points winner');
  const both = sheetRecord({ ...duel, best: supremacy, rest: supremacy }, 2, true);
  await denied(save(both.record, both.scores), 'supremacy: two winners');
  await denied(save({ ...both.record, winnerIndex: null, winnerName: 'Tie', winnerPlayerId: null }, both.scores), 'supremacy: tie');

  // Everyone level on points at the largest table is the most work for the rules.
  const played = [[2, 2, 1, 1, 1, 1], 11, 1];
  const waited = [[2, 2, 1, 1, 1, 0], 11, 0];
  for (const last of [waited, played]) {
    const { playerNames, playerIds } = people(6, true);
    const entries = [played, waited, waited, waited, waited, last];
    const tied = last === played;
    const record = {
      ownerUid: 'owner', gameSlug: 'catan', playerNames, playerIds, totals: entries.map(([, total]) => total),
      tieBreaks: entries.map(([, , tieBreak]) => tieBreak), leaderIndex: 0, winnerIndex: tied ? null : 0,
      winnerName: tied ? 'Tie' : playerNames[0], winnerPlayerId: tied ? null : playerIds[0], ...times(),
    };
    const scores = entries.map(([values, , tieBreak]) => ({ values, tieBreak }));
    await save(record, scores).catch((error) => assert.fail(`six players level on points: ${error.message}`));
    await denied(save({ ...record, leaderIndex: 1 }, scores), 'six players: wrong leader');
  }

  for (const [slug, min] of [['catan', 3], ['catan-duel', 2], ['zenith', 2], ['splendor-duel', 2], ['splendor', 2]]) {
    const sheet = sheets.find((entry) => entry.slug === slug);
    const { record, scores } = sheetRecord({ ...sheet, best: [[2, 0, 0, 0, 0, 0].slice(0, sheet.best[0].length), 2, 0], rest: [[1, 0, 0, 0, 0, 0].slice(0, sheet.best[0].length), 1, 0] }, min, false);
    await denied(save(record, scores), `${slug}: unfinished`);
  }

  for (const [slug, max] of [['skyjo', 8], ['scattergories', 6]]) {
    for (let count = 2; count <= max; count++) {
      for (const saved of [false, true]) {
        for (const rounds of [1, 20]) {
          const label = `${slug}, ${count} players, ${rounds} rounds`;
          const record = roundRecord(slug, count, saved, rounds);
          await addDoc(games, record).catch((error) => assert.fail(`${label}: ${error.message}`));
          const invalid = {
            extra: { extra: true }, owner: { ownerUid: 'other' },
            winner: { winnerIndex: 1, winnerName: record.playerNames[1], winnerPlayerId: record.playerIds[1] },
            'false tie': { winnerIndex: null, winnerName: 'Tie', winnerPlayerId: null },
            'round size': { roundScores: [...record.roundScores, 1] },
            'round score': { roundScores: record.roundScores.map(() => 1000) },
            'round fraction': { roundScores: record.roundScores.map(() => 1.5) },
            ender: { roundEnders: slug === 'skyjo' ? Array(rounds).fill(count) : [0] },
            'no rounds': { roundScores: [], roundEnders: [] },
          };
          for (const [reason, change] of Object.entries(invalid)) await denied(addDoc(games, { ...record, ...change }), `${label}: ${reason}`);
        }
      }
      const tied = roundRecord(slug, count, false, 2);
      await addDoc(games, { ...tied, totals: tied.totals.map(() => 100), winnerIndex: null, winnerName: 'Tie', winnerPlayerId: null });
      await denied(addDoc(games, { ...tied, totals: tied.totals.map(() => 100) }), `${slug}: tied winner`);
      await denied(addDoc(games, { ...tied, playerIds: tied.playerIds.map(() => 'player-0'), winnerPlayerId: 'player-0' }), `${slug}: duplicate players`);
    }
    await denied(addDoc(games, roundRecord(slug, max + 1, false, 1)), `${slug}: too many players`);
    await denied(addDoc(games, roundRecord(slug, 2, false, 21)), `${slug}: too many rounds`);
  }
  for (let count = 3; count <= 8; count++) {
    for (const saved of [false, true]) {
      for (const rounds of [1, 20]) {
        const label = `flip-7, ${count} players, ${rounds} rounds`;
        const { playerNames, playerIds } = people(count, saved);
        const record = {
          ownerUid: 'owner', gameSlug: 'flip-7', playerNames, playerIds, totals: playerNames.map((_, i) => 210 - i),
          roundScores: Array.from({ length: rounds }, () => playerNames.map((_, i) => 171 - i)).flat(), roundEnders: [],
          winnerIndex: 0, winnerName: playerNames[0], winnerPlayerId: playerIds[0], ...times(),
        };
        await addDoc(games, record).catch((error) => assert.fail(`${label}: ${error.message}`));
        const invalid = {
          winner: { winnerIndex: 1, winnerName: playerNames[1], winnerPlayerId: playerIds[1] },
          tie: { totals: playerNames.map(() => 210), winnerIndex: null, winnerName: 'Tie', winnerPlayerId: null },
          unfinished: { totals: playerNames.map((_, i) => 199 - i) },
          'round score': { roundScores: record.roundScores.map(() => 172) },
          'negative round': { roundScores: record.roundScores.map(() => -1) },
          ender: { roundEnders: [0] },
        };
        for (const [reason, change] of Object.entries(invalid)) await denied(addDoc(games, { ...record, ...change }), `${label}: ${reason}`);
      }
    }
  }
  for (const count of [2, 9]) {
    const { playerNames, playerIds } = people(count, false);
    await denied(addDoc(games, { ownerUid: 'owner', gameSlug: 'flip-7', playerNames, playerIds, totals: playerNames.map((_, i) => 210 - i),
      roundScores: playerNames.map(() => 1), roundEnders: [], winnerIndex: 0, winnerName: 'Player 1', winnerPlayerId: null, ...times() }), `flip-7: ${count} players`);
  }
  for (const [slug, min, max] of [['skull-king', 2, 8], ['wizard', 3, 6]]) {
    for (let count = min - 1; count <= max + 1; count++) {
      for (const saved of [false, true]) {
        const wizard = slug === 'wizard';
        const { playerNames, playerIds } = people(count, saved);
        const size = wizard ? 60 : 10 * count;
        const fill = (value) => Array(size).fill(value);
        const record = {
          ownerUid: 'owner', gameSlug: slug, playerNames, playerIds, totals: playerNames.map((_, i) => 1200 - i),
          roundScores: fill(-120), roundEnders: [], roundBids: fill(10), roundTricks: fill(wizard ? 20 : 9), roundBonuses: fill(wizard ? 0 : -20),
          winnerIndex: 0, winnerName: playerNames[0], winnerPlayerId: playerIds[0], ...times(),
        };
        const label = `${slug}, ${count} players, ${saved ? 'saved' : 'temporary'}`;
        if (count < min || count > max) {
          await denied(addDoc(games, record), label);
          continue;
        }
        await addDoc(games, record).catch((error) => assert.fail(`${label}: ${error.message}`));
        await addDoc(games, { ...record, totals: playerNames.map(() => 5), winnerIndex: null, winnerName: 'Tie', winnerPlayerId: null });
        const { roundBids, ...missing } = record;
        await denied(addDoc(games, missing), `${label}: no bids`);
        const invalid = {
          unfinished: { roundScores: fill(0).slice(count), roundBids: roundBids.slice(count), roundTricks: fill(1).slice(count), roundBonuses: fill(0).slice(count) },
          bid: { roundBids: fill(21) }, tricks: { roundTricks: fill(-1) }, bonus: { roundBonuses: fill(wizard ? 10 : 15) }, ender: { roundEnders: [0] },
          winner: { winnerIndex: 1, winnerName: playerNames[1], winnerPlayerId: playerIds[1] },
        };
        for (const [reason, change] of Object.entries(invalid)) await denied(addDoc(games, { ...record, ...change }), `${label}: ${reason}`);
      }
    }
  }
  // [slug, fewest and most players, most rounds, a round score, an impossible one, winning, losing and unfinished totals]
  const tallies = [
    ['6-nimmt', 2, 10, 20, 171, 172, 12, 66, 65], ['hearts', 3, 6, 20, 26, 27, 80, 100, 99], ['uno', 2, 10, 30, 999, 1000, 500, 40, 499],
    ['rummikub', 2, 6, 30, 999, 1000, 140, -20, null], ['qwirkle', 2, 4, 40, 999, 1000, 150, 90, 0], ['phase-10', 2, 6, 40, 250, 251, 300, 400, null],
    ['tarot', 3, 5, 40, -3920, 10000, 640, -320, null], ['belote', 2, 2, 30, 270, 271, 1010, 640, 999],
  ];
  for (const [slug, min, max, most, score, impossible, best, other, unfinished] of tallies) {
    for (let count = min - 1; count <= max + 1; count++) {
      for (const saved of [false, true]) {
        for (const rounds of [1, most]) {
          const { playerNames, playerIds } = people(count, saved && count <= 10);
          const deal = slug === 'tarot' ? [3, 0, 3, 2, 91, 1, 3, 2] : slug === 'belote' ? [1, 0, 162, 2] : null;
          const record = {
            ownerUid: 'owner', gameSlug: slug, playerNames, playerIds, totals: playerNames.map((_, i) => i === count - 1 ? best : other),
            roundScores: Array(rounds * count).fill(score), roundEnders: [],
            ...(slug === 'phase-10' ? { roundPhases: Array(rounds * count).fill(1), phases: Array(count).fill(10) } : {}),
            ...(deal ? { roundDeals: Array(rounds).fill(deal).flat() } : {}),
            winnerIndex: count - 1, winnerName: playerNames[count - 1], winnerPlayerId: playerIds[count - 1], ...times(),
          };
          const label = `${slug}, ${count} players, ${rounds} rounds, ${saved ? 'saved' : 'temporary'}`;
          if (count < min || count > max) {
            await denied(addDoc(games, record), label);
            continue;
          }
          await addDoc(games, record).catch((error) => assert.fail(`${label}: ${error.message}`));
          const tie = { totals: playerNames.map(() => Math.max(best, other)), winnerIndex: null, winnerName: 'Tie', winnerPlayerId: null };
          await addDoc(games, { ...record, ...tie }).catch((error) => assert.fail(`${label}, tied: ${error.message}`));
          const invalid = {
            extra: { extra: true }, owner: { ownerUid: 'other' }, ender: { roundEnders: [0] }, 'no rounds': { roundScores: [] },
            winner: { winnerIndex: 0, winnerName: playerNames[0], winnerPlayerId: playerIds[0] },
            'tied winner': { totals: tie.totals }, 'round size': { roundScores: [...record.roundScores, 1] },
            'round score': { roundScores: record.roundScores.map(() => impossible) }, 'round fraction': { roundScores: record.roundScores.map(() => 1.5) },
            ...(count > 2 ? {} : { 'false tie': { ...tie, totals: record.totals } }),
            ...(unfinished === null ? {} : { unfinished: { ...tie, totals: playerNames.map(() => unfinished) } }),
            ...(saved ? { 'unknown player': { playerIds: ['missing', ...playerIds.slice(1)] } } : {}),
            ...(slug === 'phase-10' ? {
              'winner without phase 10': { phases: playerNames.map((_, i) => i === count - 1 ? 9 : 10) },
              'no phase 10': { phases: playerNames.map(() => 9) }, phases: { roundPhases: record.roundPhases.map(() => 2) },
            } : {}),
            ...(deal ? { deal: { roundDeals: record.roundDeals.map(() => 9) }, 'missing deal': { roundDeals: record.roundDeals.slice(1) } } : {}),
          };
          for (const [reason, change] of Object.entries(invalid)) await denied(addDoc(games, { ...record, ...change }), `${label}: ${reason}`);
          if (rounds === most) {
            await denied(addDoc(games, { ...record, roundScores: [...record.roundScores, ...playerNames.map(() => score)],
              ...(record.roundPhases ? { roundPhases: [...record.roundPhases, ...playerNames.map(() => 1)] } : {}),
              ...(deal ? { roundDeals: [...record.roundDeals, ...deal] } : {}) }), `${label}: too many rounds`);
          }
          if (slug === 'phase-10') {
            // A lower total does not win without phase 10.
            await addDoc(games, { ...record, totals: playerNames.map((_, i) => i === count - 1 ? 400 : 5), phases: playerNames.map((_, i) => i === count - 1 ? 10 : 9) });
          }
        }
      }
    }
  }
  console.log('Rules passed for every new game, player count and player format.');
} finally {
  await deleteApp(app);
  await deleteApp(otherApp);
}
