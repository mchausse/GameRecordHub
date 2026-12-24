import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { AuthService } from '../../core/auth/auth.service';
import { DataExportService, EXPORT_LIMIT, exportApi, fileApi, toPlain } from './data-export.service';

describe('DataExportService', () => {
  const date = { toDate: () => new Date(Date.UTC(2026, 0, 2)) };
  const user = signal<object | null>(null);
  let stored: Record<string, Record<string, unknown>>;
  let service: DataExportService;

  beforeEach(() => {
    localStorage.removeItem('game-record-hub-exports');
    user.set({ uid: 'user-1', email: 'ada@example.com', displayName: 'Ada', photoURL: null, metadata: { creationTime: 'then' } });
    stored = {
      'users/user-1': { displayName: 'Ada', createdAt: date },
      'users/user-1/players/p1': { name: 'Grace' },
      'users/user-1/drafts/castles-of-burgundy': { phase: 2 },
      'users/user-1/drafts/castles-of-burgundy/players/0': { score: 12 },
    };
    // More games than are read at once.
    for (let index = 0; index < 23; index++) {
      stored[`users/user-1/games/g${index}`] = { gameSlug: 'azul', completedAt: date };
      stored[`users/user-1/games/g${index}/scores/0`] = { total: index };
    }
    stored['users/user-1/games/g0'] = { gameSlug: 'concordia', hasDetails: true, completedAt: date };
    stored['users/user-1/games/g0/details/rounds'] = { rounds: [{ at: date }] };
    stored['users/user-1/games/g0/inputs/0'] = { cards: 3 };
    const path = (_: unknown, ...parts: string[]) => parts.join('/');
    spyOn(exportApi, 'getFirestore').and.returnValue({} as never);
    spyOn(exportApi, 'doc').and.callFake(path as never);
    spyOn(exportApi, 'collection').and.callFake(path as never);
    spyOn(exportApi, 'getDoc').and.callFake((async (key: string) =>
      ({ exists: () => key in stored, data: () => stored[key] })) as never);
    spyOn(exportApi, 'getDocs').and.callFake((async (parent: string) => ({
      docs: Object.entries(stored)
        .filter(([key]) => key.startsWith(`${parent}/`) && !key.slice(parent.length + 1).includes('/'))
        .map(([key, data]) => ({ id: key.split('/').pop(), data: () => data })),
    })) as never);
    TestBed.configureTestingModule({ providers: [{ provide: AuthService, useValue: { user } }] });
    service = TestBed.inject(DataExportService);
  });

  it('exports every saved document exactly once', async () => {
    const data: any = await service.export();
    expect(data.account).toEqual(jasmine.objectContaining({ userId: 'user-1', email: 'ada@example.com', createdAt: 'then', lastSignInAt: null }));
    expect(data.profile).toEqual({ displayName: 'Ada', createdAt: '2026-01-02T00:00:00.000Z' });
    expect(data.players).toEqual([{ id: 'p1', name: 'Grace' }]);
    expect(data.games.length).toBe(23);
    expect(service.progress()).toEqual({ done: 23, total: 23 });
    expect(data.games.map((game: any) => game.saved_scores[0].total)).toEqual(Array.from({ length: 23 }, (_, index) => index));
    expect(data.games[0].saved_details[0].rounds).toEqual([{ at: '2026-01-02T00:00:00.000Z' }]);
    expect(data.games[0].saved_inputs).toEqual([{ id: '0', cards: 3 }]);
    expect('saved_inputs' in data.games[1]).toBeFalse();
    // Players and games, then scores for each game, and the draft's players. Only one game can have more.
    expect((exportApi.getDocs as jasmine.Spy).calls.count()).toBe(2 + 23 + 2 + 1);
    expect(data.unfinishedGames).toEqual([{ id: 'castles-of-burgundy', phase: 2, saved_players: [{ id: '0', score: 12 }] }]);
  });

  it('allows three exports per hour, and skips score sheets that cannot exist', async () => {
    spyOn(console, 'error');
    for (const key of Object.keys(stored)) if (key.includes('/games/')) delete stored[key];
    for (const gameSlug of ['lost-cities', 'sea-salt-paper', 'skyjo']) stored[`users/user-1/games/${gameSlug}`] = { gameSlug };
    for (let count = 0; count < 3; count++) await service.export();
    expect((exportApi.getDocs as jasmine.Spy).calls.count()).toBe(3 * 3);
    await expectAsync(service.export()).toBeRejectedWithError(EXPORT_LIMIT);
    expect((exportApi.getDocs as jasmine.Spy).calls.count()).toBe(3 * 3);
    localStorage.removeItem('game-record-hub-exports');
  });

  it('exports an account without any saved data', async () => {
    stored = {};
    expect(await service.export()).toEqual(jasmine.objectContaining({ profile: null, players: [], games: [], unfinishedGames: [] }));
  });

  it('fails instead of exporting a part of the data', async () => {
    (exportApi.getDocs as jasmine.Spy).and.rejectWith(new Error('offline'));
    await expectAsync(service.export()).toBeRejected();
    user.set(null);
    await expectAsync(service.export()).toBeRejected();
  });

  it('gives up on a read that never answers', async () => {
    const original = exportApi.timeout;
    exportApi.timeout = 20;
    try {
      (exportApi.getDocs as jasmine.Spy).and.callFake((parent: string) =>
        parent.endsWith('g7/scores') ? new Promise(() => undefined) : Promise.resolve({ docs: [{ id: 'g7', data: () => ({}) }] }));
      await expectAsync(service.export()).toBeRejectedWithError('The database did not answer in time.');
    } finally {
      exportApi.timeout = original;
    }
  });

  it('keeps plain values as they are', () => {
    expect(toPlain({ a: null, b: [1, 'x', false], c: { d: 0 } })).toEqual({ a: null, b: [1, 'x', false], c: { d: 0 } });
  });

  it('saves a named JSON file', async () => {
    let blob!: Blob;
    spyOn(URL, 'createObjectURL').and.callFake((value) => { blob = value as Blob; return 'blob:test'; });
    let link!: HTMLAnchorElement;
    spyOn(HTMLAnchorElement.prototype, 'click').and.callFake(function (this: HTMLAnchorElement) { link = this; });
    fileApi.save(fileApi.create('{"a":1}'), 'data.json');
    expect(link.download).toBe('data.json');
    expect(link.href).toBe('blob:test');
    expect(blob.type).toBe('application/json');
    expect(await blob.text()).toBe('{"a":1}');
  });
});
