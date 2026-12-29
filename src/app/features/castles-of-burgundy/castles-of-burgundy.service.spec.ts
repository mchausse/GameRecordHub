import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { AnalyticsService } from '../../core/analytics/analytics.service';
import { AuthService } from '../../core/auth/auth.service';
import { firebaseFirestoreApi } from '../../core/firebase/firebase';
import { emptyBurgundyPlayer } from './castles-of-burgundy.models';
import { CastlesOfBurgundyService } from './castles-of-burgundy.service';

describe('CastlesOfBurgundyService', () => {
  const user = signal<{ uid: string } | null>({ uid: 'owner' });
  const analytics = jasmine.createSpyObj('analytics', ['saved']);
  const transaction = jasmine.createSpyObj('transaction', ['get', 'set', 'delete']);
  const reference = { id: 'game-id', path: 'ref' };

  beforeEach(() => {
    user.set({ uid: 'owner' });
    analytics.saved.calls.reset();
    transaction.get.calls.reset();
    transaction.set.calls.reset();
    transaction.delete.calls.reset();
    transaction.get.and.resolveTo({ exists: () => false });
    spyOn(firebaseFirestoreApi, 'collection').and.returnValue(reference as never);
    spyOn(firebaseFirestoreApi, 'doc').and.returnValue(reference as never);
    spyOn(firebaseFirestoreApi, 'serverTimestamp').and.returnValue('timestamp' as never);
    spyOn(firebaseFirestoreApi, 'runTransaction').and.callFake(async (_db, update) => update(transaction));
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { user: user.asReadonly() } },
        { provide: AnalyticsService, useValue: analytics },
      ],
    });
  });

  [2, 3, 4].forEach((count) => {
    it(`saves and completes a ${count}-player game atomically`, async () => {
      const service = TestBed.inject(CastlesOfBurgundyService);
      const players = Array.from({ length: count }, (_, index) => ({
        ...emptyBurgundyPlayer(index), running: 20, emptySpaces: 2, finalTurnOrder: index + 1,
        finalScore: {
          unsoldGoods: index + 1, silverlings: index + 1, workers: 2 * index + 1,
          knowledge15SoldTypes: index + 1, knowledge16To23Buildings: index + 1,
          knowledge24AnimalTypes: index + 1, knowledge25SoldTiles: index + 1,
          knowledge26Bonuses: index + 1,
        },
      }));
      expect(await service.saveDraft(players, null)).toBe(1);
      expect(transaction.set).toHaveBeenCalledTimes(count + 1);
      expect(transaction.set.calls.argsFor(0)[1]).toEqual(jasmine.objectContaining({
        ownerUid: 'owner', playerCount: count, playerIds: players.map(() => null), revision: 1,
      }));
      players.forEach((player, index) => {
        expect(transaction.set.calls.argsFor(index + 1)[1]).toEqual({ player, revision: 1 });
      });
      transaction.set.calls.reset();
      transaction.get.and.resolveTo({ exists: () => true, data: () => ({ revision: 1, playerCount: count }) });
      expect(await service.complete(players, 1)).toBe('game-id');
      expect(transaction.set).toHaveBeenCalledTimes(count + 1);
      expect(transaction.set.calls.argsFor(0)[1]).toEqual(jasmine.objectContaining({
        gameSlug: 'castles-of-burgundy', totals: players.map((_, index) => 36 + 17 * index),
        winnerIndex: count - 1, winnerName: players[count - 1].name,
      }));
      players.forEach((player, index) => {
        expect(transaction.set.calls.argsFor(index + 1)[1]).toEqual(jasmine.objectContaining({
          score: player, total: 36 + 17 * index,
        }));
      });
      expect(transaction.delete).toHaveBeenCalledTimes(count + 1);
      expect(analytics.saved).toHaveBeenCalledOnceWith('castles-of-burgundy');
    });
  });

  it('completes a game that is not in the account next to the unfinished one there', async () => {
    transaction.get.and.resolveTo({ exists: () => true, data: () => ({ revision: 2, playerCount: 2 }) });
    const players = [0, 1].map((index) => ({ ...emptyBurgundyPlayer(index), running: index, emptySpaces: 0, finalTurnOrder: index + 1 }));
    await TestBed.inject(CastlesOfBurgundyService).complete(players, null);
    expect(transaction.set).toHaveBeenCalledTimes(3);
    expect(transaction.delete).not.toHaveBeenCalled();
  });

  it('rejects a stale draft instead of overwriting changes from another device', async () => {
    transaction.get.and.resolveTo({ exists: () => true, data: () => ({ revision: 2, playerCount: 2 }) });
    await expectAsync(TestBed.inject(CastlesOfBurgundyService).saveDraft(
      [emptyBurgundyPlayer(0), emptyBurgundyPlayer(1)], 1,
    )).toBeRejectedWithError('This game was changed on another device. Reload before saving.');
    expect(transaction.set).not.toHaveBeenCalled();
  });

  [2, 3, 4].forEach((count) => {
    it(`loads distinct scores from a ${count}-player draft`, async () => {
      const players = Array.from({ length: count }, (_, index) => {
        const player = emptyBurgundyPlayer(index);
        player.finalScore.unsoldGoods = index + 1;
        player.finalScore.knowledge15SoldTypes = index + 1;
        return player;
      });
      const getDoc = spyOn(firebaseFirestoreApi, 'getDoc');
      getDoc.and.returnValues(
        Promise.resolve({ exists: () => true, ref: reference, data: () => ({ playerCount: count, revision: 3 }) } as never),
        ...players.map((player) => Promise.resolve({ exists: () => true, data: () => ({ player, revision: 3 }) } as never)),
      );
      expect(await TestBed.inject(CastlesOfBurgundyService).loadDraft()).toEqual({ players, revision: 3 });
    });
  });

  it('rejects a draft whose player documents changed during loading', async () => {
    const getDoc = spyOn(firebaseFirestoreApi, 'getDoc');
    getDoc.and.returnValues(
      Promise.resolve({ exists: () => true, ref: reference, data: () => ({ playerCount: 2, revision: 3 }) } as never),
      Promise.resolve({ exists: () => true, data: () => ({ player: emptyBurgundyPlayer(0), revision: 4 }) } as never),
      Promise.resolve({ exists: () => true, data: () => ({ player: emptyBurgundyPlayer(1), revision: 3 }) } as never),
    );
    await expectAsync(TestBed.inject(CastlesOfBurgundyService).loadDraft())
      .toBeRejectedWithError('This game was changed on another device. Reload before saving.');
  });

  it('rejects saves without a signed-in user', async () => {
    user.set(null);
    await expectAsync(TestBed.inject(CastlesOfBurgundyService).loadDraft())
      .toBeRejectedWithError('Sign in before saving a game.');
  });

  it('returns no draft when none has been saved', async () => {
    spyOn(firebaseFirestoreApi, 'getDoc').and.resolveTo({ exists: () => false } as never);
    expect(await TestBed.inject(CastlesOfBurgundyService).loadDraft()).toBeNull();
  });

  it('removes the scores of players dropped from a saved draft', async () => {
    transaction.get.and.resolveTo({
      exists: () => true, data: () => ({ revision: 1, playerCount: 4, createdAt: 'original' }),
    });
    const players = [emptyBurgundyPlayer(0), emptyBurgundyPlayer(1)];
    expect(await TestBed.inject(CastlesOfBurgundyService).saveDraft(players, 1)).toBe(2);
    expect(transaction.set.calls.argsFor(0)[1]).toEqual(jasmine.objectContaining({ createdAt: 'original', revision: 2 }));
    expect(transaction.delete).toHaveBeenCalledTimes(2);
  });

  [2, 3, 4].forEach((count) => {
    it(`discards a ${count}-player draft with its player scores`, async () => {
      transaction.get.and.resolveTo({ exists: () => true, data: () => ({ revision: 3, playerCount: count }) });
      await TestBed.inject(CastlesOfBurgundyService).discardDraft(3);
      expect(transaction.delete).toHaveBeenCalledTimes(count + 1);
    });
  });

  it('does not discard a draft that is missing or was changed on another device', async () => {
    const service = TestBed.inject(CastlesOfBurgundyService);
    await expectAsync(service.discardDraft(1)).toBeRejectedWithError(/changed on another device/);
    transaction.get.and.resolveTo({ exists: () => true, data: () => ({ revision: 2, playerCount: 2 }) });
    await expectAsync(service.discardDraft(1)).toBeRejectedWithError(/changed on another device/);
    expect(transaction.delete).not.toHaveBeenCalled();
  });
});
