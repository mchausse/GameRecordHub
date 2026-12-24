import { Timestamp } from 'firebase/firestore';

import { FULL_READ_INTERVAL, GAME_STORE_KEY, gameStore } from './game-store';

describe('gameStore', () => {
  const games = [{ id: 'one', data: { gameSlug: 'azul', totals: [3, 2], playerIds: ['a', null], completedAt: new Timestamp(100, 123456000), createdAt: new Timestamp(90, 0) } }];

  beforeEach(() => localStorage.removeItem(GAME_STORE_KEY));
  afterEach(() => localStorage.removeItem(GAME_STORE_KEY));

  it('returns games exactly as they were, only to their owner', () => {
    const now = Date.now();
    gameStore.write('ada', now, games);
    expect(gameStore.read('ada')).toEqual({ readAt: now, games });
    expect(gameStore.read('ada')!.games[0].data['completedAt'].isEqual(games[0].data.completedAt)).toBeTrue();
    expect(gameStore.read('mia')).toBeNull();
  });

  it('expires after a week, or when the clock moved back', () => {
    gameStore.write('ada', Date.now() - FULL_READ_INTERVAL, games);
    expect(gameStore.read('ada')).toBeNull();
    gameStore.write('ada', Date.now() + 60_000, games);
    expect(gameStore.read('ada')).toBeNull();
  });

  it('ignores damaged or older copies', () => {
    for (const stored of ['{', 'null', '{"version":0,"games":[]}', '{"version":1}',
      JSON.stringify({ version: 1, uid: 'ada', readAt: Date.now() - 1, games: [{}] })]) {
      localStorage.setItem(GAME_STORE_KEY, stored);
      expect(gameStore.read('ada')).toBeNull();
    }
  });

  it('is removed for anyone else', () => {
    gameStore.write('ada', Date.now(), games);
    gameStore.keepOnly('ada');
    expect(localStorage.getItem(GAME_STORE_KEY)).not.toBeNull();
    gameStore.keepOnly('mia');
    expect(localStorage.getItem(GAME_STORE_KEY)).toBeNull();
    gameStore.write('ada', Date.now(), games);
    gameStore.keepOnly(null);
    expect(localStorage.getItem(GAME_STORE_KEY)).toBeNull();
  });

  it('keeps nothing when storage is full', () => {
    gameStore.write('ada', Date.now(), games);
    spyOn(Storage.prototype, 'setItem').and.throwError('full');
    gameStore.write('ada', Date.now(), games);
    expect(gameStore.read('ada')).toBeNull();
  });
});
