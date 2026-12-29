import assert from 'node:assert/strict';
import { deleteApp, initializeApp } from 'firebase/app';
import { addDoc, collection, connectFirestoreEmulator, deleteDoc, doc, getFirestore, serverTimestamp, setDoc, setLogLevel, updateDoc, writeBatch } from 'firebase/firestore';

setLogLevel('silent');
const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080').split(':');
const connect = (name) => {
  const app = initializeApp({ projectId: 'demo-forfeits', apiKey: 'demo' }, name);
  const db = getFirestore(app);
  connectFirestoreEmulator(db, host, Number(port), { mockUserToken: { sub: name, user_id: name } });
  return { app, db };
};
const owner = connect('owner');
const other = connect('other');
const games = collection(owner.db, 'users', 'owner', 'games');
const denied = (promise, message) => assert.rejects(promise, (error) => error.code === 'permission-denied', message);

/** The last seat gives up and the first one wins. */
const game = (slug, count, change = {}) => ({
  ownerUid: 'owner', gameSlug: slug,
  playerNames: Array.from({ length: count }, (_, i) => `Player ${i + 1}`), playerIds: Array(count).fill(null),
  forfeited: [count - 1], places: Array.from({ length: count }, (_, i) => i + 1), totals: Array.from({ length: count }, (_, i) => i ? 5 : null),
  winnerIndex: 0, winnerName: 'Player 1', winnerPlayerId: null, createdAt: serverTimestamp(), completedAt: serverTimestamp(), ...change,
});

const slugs = ['lost-cities', 'sea-salt-paper', 'castle-combo', 'concordia', 'castles-of-burgundy', 'dominion',
  'azul', 'harmonies', 'wingspan', 'clank-catacombs', 'targi', 'its-a-wonderful-world', 'hansa-teutonica', 'zenith', 'catan-duel', 'catan',
  'mlem', 'dice-hospital', 'ticket-to-ride', 'carcassonne', 'terraforming-mars', 'ark-nova', 'dune-imperium-uprising', 'everdell', '7-wonders',
  '7-wonders-duel', 'agricola', 'scythe', 'cascadia', 'sushi-go', 'sushi-go-party', 'fantasy-realms', 'splendor', 'splendor-duel', 'kingdomino',
  'qwixx', 'yahtzee', 'patchwork', 'forest-shuffle', 'calico', 'point-salad', 'faraway', 'great-western-trail', 'lost-ruins-of-arnak',
  'brass-birmingham', 'viticulture', 'earth', 'seti', 'skyjo', 'scattergories', 'flip-7', 'skull-king', 'wizard', '6-nimmt', 'hearts', 'uno',
  'rummikub', 'qwirkle', 'phase-10', 'tarot', 'belote'];
for (const slug of slugs) await addDoc(games, game(slug, 2));
for (let count = 2; count <= 10; count++) await addDoc(games, game('uno', count));

// Ten saved players are the most lookups and comparisons a save can need.
const ids = Array.from({ length: 10 }, (_, i) => `player-${i}`);
for (const id of ids) {
  await setDoc(doc(owner.db, 'users', 'owner', 'players', id), { ownerUid: 'owner', name: id, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
}
const saved = await addDoc(games, game('uno', 10, { playerIds: ids, winnerPlayerId: ids[0] }));

const shared = { places: [1, 1, 3], winnerIndex: null, winnerName: 'Tie' };
await addDoc(games, game('azul', 3, shared));
await addDoc(games, game('azul', 3, { forfeited: [0, 2], places: [2, 1, 2], winnerIndex: 1, winnerName: 'Player 2', totals: [null, null, null] }));

for (const [name, change] of Object.entries({
  'an unknown game': { gameSlug: 'chess' },
  'someone else’s game': { ownerUid: 'other' },
  'nobody giving up': { forfeited: [] },
  'everyone giving up': { forfeited: [0, 1, 2], places: [1, 1, 1] },
  'the same seat twice': { forfeited: [2, 2] },
  'a seat outside the table': { forfeited: [3] },
  'a winner who gave up': { forfeited: [0] },
  'a forfeit that is not last': { places: [1, 3, 2] },
  'a missing place': { places: [1, 2] },
  'the wrong winner': { winnerIndex: 1, winnerName: 'Player 2' },
  'the wrong name': { winnerName: 'Player 2' },
  'a tie with one leader': { winnerIndex: null, winnerName: 'Tie' },
  'a winner of a tie': { places: [1, 1, 3] },
  'an unknown player': { playerIds: ['nobody', null, null], winnerPlayerId: 'nobody' },
  'the same player twice': { playerIds: [ids[0], ids[0], null], winnerPlayerId: ids[0] },
  'an empty name': { playerNames: ['Player 1', '', 'Player 3'] },
  'a total that is not a number': { totals: ['many', 5, 5] },
  'a missing total': { totals: [1, 2] },
  'an extra field': { note: 'hello' },
  'an old date': { completedAt: new Date(0) },
})) await denied(addDoc(games, game('azul', 3, change)), name);
await denied(addDoc(games, game('azul', 1, { forfeited: [0] })), 'a solo game');
await denied(addDoc(collection(other.db, 'users', 'owner', 'games'), game('azul', 2)), 'another account');

const batch = writeBatch(owner.db);
const withScores = doc(games);
batch.set(withScores, game('azul', 2));
batch.set(doc(withScores, 'scores', '0'), { score: { values: [1, 0, 0, 0], tieBreak: 0 }, index: 0, total: 1, createdAt: serverTimestamp() });
await denied(batch.commit(), 'score sheets next to a forfeit');
await denied(updateDoc(saved, { winnerName: 'Player 2' }), 'a change after saving');
await deleteDoc(saved);

await Promise.all([deleteApp(owner.app), deleteApp(other.app)]);
console.log(`Forfeit rules passed for ${slugs.length} games.`);
