import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Timestamp } from 'firebase/firestore';

import { AuthService } from '../auth/auth.service';
import { AnalyticsService } from '../analytics/analytics.service';
import { firebaseFirestoreApi } from '../firebase/firebase';
import { GAME_STORE_KEY } from './game-store';
import { GameRecordsService, GameSlug, NewLostCitiesGame, NewSeaSaltPaperGame } from './game-records.service';
import { emptyConcordiaManualScore, emptyConcordiaScore } from '../../features/concordia/concordia.models';
import { emptyRound } from '../../features/lost-cities/lost-cities.models';
import { DominionScore } from '../../features/dominion/dominion.models';
import { SCORE_SHEETS, ScoreSheetSlug } from '../../features/score-sheets/score-sheets.models';
import { calculatePlayerRatings } from '../players/player-ratings';

describe('GameRecordsService', () => {
  const authUser = signal<{ uid: string } | null>({ uid: 'user-1' });
  const analytics = jasmine.createSpyObj('analytics', ['saved']);

  afterEach(() => localStorage.removeItem(GAME_STORE_KEY));

  beforeEach(() => {
    localStorage.removeItem(GAME_STORE_KEY);
    authUser.set({ uid: 'user-1' });
    analytics.saved.calls.reset();
    spyOn(firebaseFirestoreApi, 'collection').and.returnValue({ path: 'games' } as never);
    spyOn(firebaseFirestoreApi, 'addDoc');
    spyOn(firebaseFirestoreApi, 'getDocs');
    spyOn(firebaseFirestoreApi, 'orderBy').and.returnValue({ order: true } as never);
    spyOn(firebaseFirestoreApi, 'query').and.returnValue({ query: true } as never);
    spyOn(firebaseFirestoreApi, 'where').and.returnValue({ filter: true } as never);
    spyOn(firebaseFirestoreApi, 'serverTimestamp').and.returnValue({ timestamp: true } as never);

    TestBed.configureTestingModule({
      providers: [
        GameRecordsService,
        { provide: AuthService, useValue: { user: authUser.asReadonly() } },
        { provide: AnalyticsService, useValue: analytics },
      ],
    });
  });

    for (const slug of ['azul', 'harmonies', 'wingspan', 'clank-catacombs'] as ScoreSheetSlug[]) {
      const definition = SCORE_SHEETS[slug];
      for (let count = definition.minPlayers; count <= definition.maxPlayers; count++) {
        it(`saves and reloads ${slug} with ${count} players`, async () => {
          const batch = jasmine.createSpyObj('batch', ['set', 'commit']);
          batch.commit.and.resolveTo();
          spyOn(firebaseFirestoreApi, 'doc').and.returnValue({ id: 'sheet-id' } as never);
          spyOn(firebaseFirestoreApi, 'writeBatch').and.returnValue(batch);
          const names = Array.from({ length: count }, (_, index) => `Player ${index + 1}`);
          const scores = names.map((_, index) => ({
            values: definition.fields.map((__, field) => field === 0 ? index + 1 : 0),
            tieBreak: slug === 'clank-catacombs' ? index + 1 : 0,
            ...(slug === 'clank-catacombs' ? { outcome: 'rescued' as const } : {}),
          }));
          const ids = names.map((_, index) => index === count - 1 ? 'saved-player' : null);
          const service = TestBed.inject(GameRecordsService);
          await service.saveScoreSheetGame({ gameSlug: slug, playerNames: names, playerIds: ids, scores });
          const saved = batch.set.calls.first().args[1];
          expect(saved.totals).toEqual(names.map((_, index) => index + 1));
          expect(saved.winnerIndex).toBe(count === 1 ? null : count - 1);
          expect(saved.winnerName).toBe(count === 1 ? 'Solo' : names[count - 1]);
          expect(saved.winnerPlayerId).toBe(count === 1 ? null : 'saved-player');
          expect(analytics.saved).toHaveBeenCalledWith(slug);
          const timestamp = Timestamp.fromDate(new Date());
          const getDoc = spyOn(firebaseFirestoreApi, 'getDoc');
          getDoc.and.callFake((() => {
            const index = getDoc.calls.count() - 1;
            return Promise.resolve({ exists: () => true, data: () => index === 0
              ? { ...saved, createdAt: timestamp, completedAt: timestamp } : { score: scores[index - 1] } });
          }) as never);
          const loaded = await service.game('sheet-id');
          expect('scores' in loaded && loaded.scores).toEqual(scores);
        });
      }
    }

    it('saves and reloads the computed score sheets, and refuses unfinished games', async () => {
      const batch = jasmine.createSpyObj('batch', ['set', 'commit']);
      batch.commit.and.resolveTo();
      spyOn(firebaseFirestoreApi, 'doc').and.returnValue({ id: 'sheet-id' } as never);
      spyOn(firebaseFirestoreApi, 'writeBatch').and.returnValue(batch);
      const service = TestBed.inject(GameRecordsService);
      const zenith = [{ values: [3, 0, 0, 0, 0], tieBreak: 1 }, { values: [0, 2, 2, 0, 0], tieBreak: 0 }];
      const game = { gameSlug: 'zenith' as const, playerNames: ['Ada', 'Mia'], playerIds: ['ada', null] };
      await service.saveScoreSheetGame({ ...game, scores: zenith });
      expect(batch.set.calls.first().args[1]).toEqual(jasmine.objectContaining({
        totals: [3, 4], tieBreaks: [1, 0], leaderIndex: 0, winnerIndex: 0, winnerName: 'Ada', winnerPlayerId: 'ada',
      }));
      await expectAsync(service.saveScoreSheetGame({ ...game, scores: [zenith[1], zenith[1]] })).toBeRejected();
    });

    it('saves Skyjo in one document with the lowest total winning', async () => {
      const addDoc = firebaseFirestoreApi.addDoc as jasmine.Spy;
      addDoc.and.resolveTo({ id: 'skyjo-id' });
      const service = TestBed.inject(GameRecordsService);
      const game = {
        gameSlug: 'skyjo' as const, playerNames: ['Ada', 'Mia'], playerIds: [null, 'mia'],
        roundScores: [{ scores: [60, 20], ender: 0 }],
      };
      expect(await service.saveRoundSheetGame(game)).toBe('skyjo-id');
      expect(addDoc.calls.mostRecent().args[1]).toEqual(jasmine.objectContaining({
        gameSlug: 'skyjo', roundScores: [60, 20], roundEnders: [0], totals: [120, 20], winnerIndex: 1, winnerName: 'Mia', winnerPlayerId: 'mia', ownerUid: 'user-1',
      }));
      expect(analytics.saved).toHaveBeenCalledOnceWith('skyjo');
      const timestamp = Timestamp.fromDate(new Date());
      const stored = { ...addDoc.calls.mostRecent().args[1], createdAt: timestamp, completedAt: timestamp };
      spyOn(firebaseFirestoreApi, 'doc').and.returnValue({} as never);
      spyOn(firebaseFirestoreApi, 'getDoc').and.resolveTo({ id: 'skyjo-id', exists: () => true, data: () => stored } as never);
      (firebaseFirestoreApi.getDocs as jasmine.Spy).and.resolveTo({ docs: [{ id: 'skyjo-id', data: () => stored }] });
      for (const loaded of [await service.game('skyjo-id'), (await service.gamesForRatings())[0]]) {
        expect('roundScores' in loaded && loaded.roundScores).toEqual(game.roundScores);
      }
      await expectAsync(service.saveRoundSheetGame({ ...game, roundScores: [{ scores: [40, 20], ender: 0 }] })).toBeRejected();
      await expectAsync(service.saveRoundSheetGame({ ...game, roundScores: [{ scores: [60, 20], ender: null }] })).toBeRejected();
      await expectAsync(service.saveRoundSheetGame({ ...game, playerNames: ['Ada', ' '] })).toBeRejected();
      await service.saveRoundSheetGame({ ...game, gameSlug: 'scattergories', roundScores: [{ scores: [5, 5], ender: null }] });
      expect(addDoc.calls.mostRecent().args[1]).toEqual(jasmine.objectContaining({ winnerIndex: null, winnerName: 'Tie', winnerPlayerId: null }));
      authUser.set(null);
      await expectAsync(service.saveRoundSheetGame(game)).toBeRejectedWithError('Sign in before saving a game.');
    });

    it('ranks the lowest Skyjo totals first', async () => {
      const completedAt = Timestamp.fromDate(new Date());
      (firebaseFirestoreApi.getDocs as jasmine.Spy).and.resolveTo({ docs: [{
        id: 'game', data: () => ({ playerNames: ['Ada', 'Mia', 'Sam'], totals: [120, 20, 55], completedAt }),
      }] });
      const entries = await TestBed.inject(GameRecordsService).leaderboard('skyjo');
      expect(entries.map(({ score }) => score)).toEqual([20, 55, 120]);
    });

    for (const count of [2, 3, 4, 5]) {
      for (const mode of ['calculated', 'manual'] as const) {
        it(`persists ${mode} Concordia with ${count} players and the tiebreak winner`, async () => {
          const batch = jasmine.createSpyObj('batch', ['set', 'commit']);
          batch.commit.and.resolveTo();
          spyOn(firebaseFirestoreApi, 'doc').and.returnValue({ id: 'concordia-id' } as never);
          spyOn(firebaseFirestoreApi, 'writeBatch').and.returnValue(batch);
          const names = Array.from({ length: count }, (_, i) => `Player ${i + 1}`);
          const ids = names.map((_, i) => i === count - 1 ? 'winner' : null);
          const scores = names.map((_, i) => ({ ...emptyConcordiaManualScore(), vesta: i >= 2 ? 7 : 0 }));
          const totals = names.map((_, i) => i === 0 ? 0 : 7);
          await TestBed.inject(GameRecordsService).saveConcordiaGame({
            gameSlug: 'concordia', playerNames: names, playerIds: ids,
            scoringMode: mode, scores, totals, concordiaHolder: 1, praefectusHolder: 0,
          });
          expect(batch.set).toHaveBeenCalledWith(
            jasmine.anything(), jasmine.objectContaining({
              scoringMode: mode, playerIds: ids, winnerName: names[count - 1], winnerPlayerId: 'winner',
            }),
          );
          expect(batch.set).toHaveBeenCalledTimes(count + 1);
          expect(batch.set.calls.argsFor(1)[1]).toEqual({ score: scores[0], index: 0, baseTotal: 0, createdAt: { timestamp: true } });
          expect(batch.commit).toHaveBeenCalled();
          expect(analytics.saved).toHaveBeenCalledOnceWith('concordia');
        });
      }

      it('loads stored Sea Salt & Paper round arrays', async () => {
        spyOn(firebaseFirestoreApi, 'doc').and.returnValue({ id: 'game' } as never);
        const timestamp = Timestamp.fromDate(new Date());
        spyOn(firebaseFirestoreApi, 'getDoc').and.resolveTo({
          id: 'game', exists: () => true,
          data: () => ({ gameSlug: 'sea-salt-paper', roundScores: [{ scores: [10, 20, 30] }, { scores: [5, 6, 7] }],
            createdAt: timestamp, completedAt: timestamp }),
        } as never);
        const game = await TestBed.inject(GameRecordsService).game('game');
        expect(game.gameSlug === 'sea-salt-paper' && 'roundScores' in game && game.roundScores).toEqual([[10, 20, 30], [5, 6, 7]]);
      });

      for (const slug of ['castle-combo', 'concordia', 'castles-of-burgundy', 'dominion'] as const) {
        it(`loads ${slug} player score documents and preserves old formats`, async () => {
          spyOn(firebaseFirestoreApi, 'doc').and.returnValue({ id: 'game' } as never);
          const timestamp = Timestamp.fromDate(new Date());
          const getDoc = spyOn(firebaseFirestoreApi, 'getDoc');
          getDoc.and.callFake((() => {
            const index = getDoc.calls.count() - 1;
            const data = index === 0
              ? { gameSlug: slug, playerNames: ['A', 'B'], createdAt: timestamp, completedAt: timestamp }
              : { score: { marker: index } };
            return Promise.resolve({ id: 'game', exists: () => true, data: () => data });
          }) as never);
          const game = await TestBed.inject(GameRecordsService).game('game');
          expect(JSON.stringify('scores' in game && game.scores)).toBe(JSON.stringify([{ marker: 1 }, { marker: 2 }]));
          if (game.gameSlug === 'concordia') expect('calculatedScores' in game).toBeFalse();
        });
      }

      it('reports a missing score document rather than displaying incomplete data', async () => {
        spyOn(firebaseFirestoreApi, 'doc').and.returnValue({ id: 'game' } as never);
        spyOn(firebaseFirestoreApi, 'getDoc').and.returnValues(
          Promise.resolve({ exists: () => true, data: () => ({ gameSlug: 'castle-combo', playerNames: ['A'] }) } as never),
          Promise.resolve({ exists: () => false } as never),
        );
        await expectAsync(TestBed.inject(GameRecordsService).game('game'))
          .toBeRejectedWithError('A saved score is missing.');
      });

      it('loads legacy Castle Combo scores directly from the game document', async () => {
        spyOn(firebaseFirestoreApi, 'doc').and.returnValue({ id: 'game' } as never);
        const timestamp = Timestamp.fromDate(new Date());
        const scores = [{ cardScores: [1, 2, 3, 4, 5, 6, 7, 8, 9], keys: 2, gold: 3 }];
        const getDoc = spyOn(firebaseFirestoreApi, 'getDoc').and.resolveTo({
          id: 'game', exists: () => true,
          data: () => ({ gameSlug: 'castle-combo', playerNames: ['A'], scores, createdAt: timestamp, completedAt: timestamp }),
        } as never);
        const game = await TestBed.inject(GameRecordsService).game('game');
        expect(game.gameSlug === 'castle-combo' && 'scores' in game && game.scores).toEqual(scores);
        expect(getDoc).toHaveBeenCalledTimes(1);
      });
    }
  const lostCitiesGame = (player1: number, player2: number): NewLostCitiesGame => ({
    gameSlug: 'lost-cities',
    expeditionCount: 5,
    playerNames: ['Ada', 'Grace'],
    roundScores: [
      { player1, player2 },
      { player1: 0, player2: 0 },
      { player1: 0, player2: 0 },
    ],
    totals: { player1, player2 },
    playerIds: ['ada', null],
  });

  for (const count of [2, 3, 4]) {
    it(`atomically saves Dominion scores and the tie-break winner for ${count} players`, async () => {
      const batch = jasmine.createSpyObj('batch', ['set', 'commit']);
      batch.commit.and.resolveTo();
      spyOn(firebaseFirestoreApi, 'doc').and.returnValue({ id: 'dominion-id' } as never);
      spyOn(firebaseFirestoreApi, 'writeBatch').and.returnValue(batch);
      const scores: DominionScore[] = Array.from({ length: count }, (_, i) => ({
        estates: 3, duchies: 0, provinces: 0, curses: 0, gardens: 1, deckSize: 19,
        adjustment: -2, turns: i === count - 1 ? 9 : 10,
      }));
      const names = scores.map((_, i) => `Player ${i + 1}`);
      const ids = scores.map((_, i) => i === count - 1 ? 'winner' : null);
      await TestBed.inject(GameRecordsService).saveDominionGame({
        gameSlug: 'dominion', playerNames: names, playerIds: ids, scores, totals: scores.map(() => 2),
      });
      expect(batch.set.calls.argsFor(0)[1]).toEqual(jasmine.objectContaining({
        turns: scores.map((score) => score.turns), winnerIndex: count - 1, tied: false,
        winnerName: names[count - 1], winnerPlayerId: 'winner',
      }));
      expect(batch.set.calls.argsFor(count)[1]).toEqual(jasmine.objectContaining({ score: scores[count - 1], total: 2 }));
      expect(batch.commit).toHaveBeenCalled();
      expect(analytics.saved).toHaveBeenCalledOnceWith('dominion');
      scores.forEach((score) => { score.turns = 10; });
      await TestBed.inject(GameRecordsService).saveDominionGame({
        gameSlug: 'dominion', playerNames: names, playerIds: ids, scores, totals: scores.map(() => 2),
      });
      expect(batch.set.calls.argsFor(count + 1)[1]).toEqual(jasmine.objectContaining({
        winnerIndex: 0, tied: true, winnerName: 'Tie', winnerPlayerId: null,
      }));
    });
  }

  it('refuses to persist Dominion totals that do not match the score sheets', async () => {
    const scores: DominionScore[] = Array.from({ length: 2 }, () => ({
      estates: 0, duchies: 0, provinces: 0, curses: 0, gardens: 0, deckSize: 0, adjustment: 0, turns: 10,
    }));
    await expectAsync(TestBed.inject(GameRecordsService).saveDominionGame({
      gameSlug: 'dominion', playerNames: ['A', 'B'], playerIds: [null, null], scores, totals: [1, 0],
    })).toBeRejectedWithError('Correct the invalid score fields.');
  });

  for (const expeditionCount of [5, 6] as const) {
    it(`atomically saves all Lost Cities inputs for ${expeditionCount} expeditions`, async () => {
      const batch = jasmine.createSpyObj('batch', ['set', 'commit']);
      batch.commit.and.resolveTo();
      spyOn(firebaseFirestoreApi, 'doc').and.returnValue({ id: 'game' } as never);
      spyOn(firebaseFirestoreApi, 'writeBatch').and.returnValue(batch);
      const rounds = [emptyRound(), emptyRound(), emptyRound()];
      rounds[1].player2.purple.values = [10];
      await TestBed.inject(GameRecordsService).saveLostCitiesGame({
        ...lostCitiesGame(0, 0), expeditionCount, rounds,
      });
      expect(batch.set).toHaveBeenCalledTimes(7);
      expect(batch.set.calls.argsFor(0)[1]).toEqual(jasmine.objectContaining({ hasDetails: true }));
      expect(batch.set.calls.argsFor(4)[1]).toEqual({ index: 3, expeditions: rounds[1].player2 });
      expect(batch.commit).toHaveBeenCalled();
    });
  }

  it('loads the stored Lost Cities sheet and rejects mismatched totals', async () => {
    const ref = { id: 'game' };
    spyOn(firebaseFirestoreApi, 'doc').and.returnValue(ref as never);
    const getDoc = spyOn(firebaseFirestoreApi, 'getDoc');
    const rounds = [emptyRound(), emptyRound(), emptyRound()];
    rounds[0].player1.yellow.values = [10];
    const timestamp = Timestamp.fromDate(new Date());
    const snapshot = (data: object) => ({ id: 'game', exists: () => true, data: () => data });
    const parent = { gameSlug: 'lost-cities', playerNames: ['A', 'B'], hasDetails: true, expeditionCount: 5,
      roundScores: [{ player1: -10, player2: 0 }, { player1: 0, player2: 0 }, { player1: 0, player2: 0 }],
      createdAt: timestamp, completedAt: timestamp };
    getDoc.and.callFake((() => {
      const calls = getDoc.calls.count() - 1;
      return Promise.resolve(calls === 0 ? snapshot(parent)
        : snapshot({ expeditions: rounds[Math.floor((calls - 1) / 2)][calls % 2 ? 'player1' : 'player2'] }));
    }) as never);
    const service = TestBed.inject(GameRecordsService);
    const game = await service.game('game');
    expect(game.gameSlug === 'lost-cities' && 'rounds' in game && game.rounds).toEqual(rounds);
    getDoc.calls.reset();
    parent.roundScores[0].player1 = 0;
    service.forget();
    await expectAsync(service.game('game')).toBeRejectedWithError('Saved score sheet does not match the recorded scores.');
  });

  for (const count of [2, 3, 4, 5]) {
    it(`writes and reloads calculated Concordia inputs for ${count} players`, async () => {
      const batch = jasmine.createSpyObj('batch', ['set', 'commit']);
      batch.commit.and.resolveTo();
      const ref = { id: 'game' };
      spyOn(firebaseFirestoreApi, 'doc').and.returnValue(ref as never);
      spyOn(firebaseFirestoreApi, 'writeBatch').and.returnValue(batch);
      const names = Array.from({ length: count }, (_, i) => `Player ${i + 1}`);
      const inputs = names.map((_, i) => ({ ...emptyConcordiaScore(), coins: i }));
      const scores = names.map(() => emptyConcordiaManualScore());
      const service = TestBed.inject(GameRecordsService);
      await service.saveConcordiaGame({ gameSlug: 'concordia', playerNames: names, playerIds: names.map(() => null),
        scoringMode: 'calculated', scores, calculatedScores: inputs, totals: names.map((_, i) => i === 0 ? 7 : 0),
        concordiaHolder: 0, praefectusHolder: 0 });
      expect(batch.set).toHaveBeenCalledTimes(1 + count * 2);
      expect(batch.set.calls.argsFor(0)[1]).toEqual(jasmine.objectContaining({ hasInputs: true }));
      const timestamp = Timestamp.fromDate(new Date());
      const getDoc = spyOn(firebaseFirestoreApi, 'getDoc');
      getDoc.and.callFake((() => {
        const index = getDoc.calls.count() - 1;
        const data = index === 0 ? { gameSlug: 'concordia', playerNames: names, hasInputs: true, createdAt: timestamp, completedAt: timestamp }
          : index <= count ? { score: scores[index - 1] } : { input: inputs[index - count - 1] };
        return Promise.resolve({ id: 'game', exists: () => true, data: () => data });
      }) as never);
      const game = await service.game('game');
      expect(game.gameSlug === 'concordia' && 'calculatedScores' in game && game.calculatedScores).toEqual(inputs);
    });
  }

  it('requires authentication before saving Lost Cities', async () => {
    authUser.set(null);
    const service = TestBed.inject(GameRecordsService);

    await expectAsync(service.saveLostCitiesGame(lostCitiesGame(1, 0)))
      .toBeRejectedWithError('Sign in before saving a game.');
    expect(firebaseFirestoreApi.addDoc).not.toHaveBeenCalled();
    expect(analytics.saved).not.toHaveBeenCalled();
  });

  [
    [5, 2, 'Ada'],
    [2, 5, 'Grace'],
    [3, 3, 'Tie'],
  ].forEach(([player1, player2, winnerName]) => {
    it(`saves Lost Cities winner ${winnerName}`, async () => {
      const service = TestBed.inject(GameRecordsService);
      (firebaseFirestoreApi.addDoc as jasmine.Spy).and.resolveTo({ id: 'lost-id' });

      const id = await service.saveLostCitiesGame(lostCitiesGame(player1 as number, player2 as number));

      expect(id).toBe('lost-id');
      expect(analytics.saved).toHaveBeenCalledOnceWith('lost-cities');
      expect(firebaseFirestoreApi.addDoc as jasmine.Spy).toHaveBeenCalledWith(
        jasmine.objectContaining({ path: 'games' }),
        jasmine.objectContaining({
          ownerUid: 'user-1',
          winnerName,
          winnerPlayerId: winnerName === 'Ada' ? 'ada' : winnerName === 'Grace' ? null : null,
        }),
      );
    });
  });

  it('requires authentication before saving Sea Salt & Paper', async () => {
    authUser.set(null);
    const service = TestBed.inject(GameRecordsService);
    const game = {
      gameSlug: 'sea-salt-paper',
      playerNames: ['Ada', 'Grace'],
      roundScores: [[40, 0]],
      totals: [40, 0],
      targetScore: 40,
    } satisfies NewSeaSaltPaperGame;

    await expectAsync(service.saveSeaSaltPaperGame(game))
      .toBeRejectedWithError('Sign in before saving a game.');
  });

  [2, 3, 4].forEach((playerCount) => {
    it(`persists saved-player IDs for a ${playerCount}-player Sea Salt & Paper game`, async () => {
      const service = TestBed.inject(GameRecordsService);
      (firebaseFirestoreApi.addDoc as jasmine.Spy).and.resolveTo({ id: 'sea-id' });
      const names = Array.from({ length: playerCount }, (_, index) => `Player ${index + 1}`);
      const playerIds = Array.from({ length: playerCount }, (_, index) => index === 0 ? 'ada' : null);
      const totals = names.map((_, index) => index === 0 ? 40 : 0);

      await service.saveSeaSaltPaperGame({
        gameSlug: 'sea-salt-paper',
        playerNames: names,
        playerIds,
        roundScores: [totals],
        totals,
        targetScore: playerCount === 2 ? 40 : playerCount === 3 ? 35 : 30,
      });
      expect(analytics.saved).toHaveBeenCalledOnceWith('sea-salt-paper');

      expect(firebaseFirestoreApi.addDoc).toHaveBeenCalledWith(
        jasmine.anything(),
        jasmine.objectContaining({
          playerIds,
          winnerPlayerId: 'ada',
        }),
      );
    });
  });

  [
    {
      label: 'a unique leader',
      names: ['Ada', 'Grace'],
      rounds: [[10, 4], [31, 30]],
      winner: 'Ada',
    },
    {
      label: 'the final-round leader when match totals tie',
      names: ['Ada', 'Grace'],
      rounds: [[20, 10], [10, 20]],
      winner: 'Grace',
    },
    {
      label: 'a tie when leaders also tie in the final round',
      names: ['Ada', 'Grace', 'Katherine'],
      rounds: [[20, 20, 20], [10, 10, 10]],
      winner: 'Tie',
    },
  ].forEach(({ label, names, rounds, winner }) => {
    it(`saves Sea Salt & Paper with ${label}`, async () => {
      const service = TestBed.inject(GameRecordsService);
      (firebaseFirestoreApi.addDoc as jasmine.Spy).and.resolveTo({ id: 'sea-id' });
      const totals = names.map((_, index) => rounds.reduce((sum, round) => sum + round[index], 0));
      const game = {
        gameSlug: 'sea-salt-paper',
        playerNames: names,
        roundScores: rounds,
        totals,
        targetScore: 40,
      } as NewSeaSaltPaperGame;

      await service.saveSeaSaltPaperGame(game);

      expect(firebaseFirestoreApi.addDoc as jasmine.Spy).toHaveBeenCalledWith(
        jasmine.objectContaining({ path: 'games' }),
        jasmine.objectContaining({
          winnerName: winner,
          roundScores: rounds.map((scores) => ({ scores })),
        }),
      );
    });
  });

  it('resolves an empty-totals tie if no rounds exist', async () => {
    const service = TestBed.inject(GameRecordsService);
    (firebaseFirestoreApi.addDoc as jasmine.Spy).and.resolveTo({ id: 'sea-id' });

    await service.saveSeaSaltPaperGame({
      gameSlug: 'sea-salt-paper',
      playerNames: ['Ada', 'Grace'],
      roundScores: [],
      totals: [0, 0],
      targetScore: 40,
    });

    expect(firebaseFirestoreApi.addDoc as jasmine.Spy).toHaveBeenCalledWith(
      jasmine.objectContaining({ path: 'games' }),
      jasmine.objectContaining({ winnerName: 'Tie' }),
    );
  });

  [1, 2, 3, 4].forEach((playerCount) => {
    it(`saves a ${playerCount}-player Castle Combo game with a 3x3 grid`, async () => {
      const service = TestBed.inject(GameRecordsService);
      const batch = jasmine.createSpyObj('batch', ['set', 'commit']);
      batch.commit.and.resolveTo();
      spyOn(firebaseFirestoreApi, 'doc').and.returnValue({ id: 'castle-id' } as never);
      spyOn(firebaseFirestoreApi, 'writeBatch').and.returnValue(batch);
      const playerNames = Array.from({ length: playerCount }, (_, index) => `Player ${index + 1}`);
      const playerIds = playerNames.map((_, index) => index === 0 ? 'ada' : null);
      const scores = playerNames.map((_, index) => ({
        cardScores: [index + 1, 0, 0, 0, 0, 0, 0, 0, 0],
        keys: 1,
        gold: index,
      }));

      const totals = scores.map((score) => score.cardScores.reduce((sum, value) => sum + value, score.keys));
      const id = await service.saveCastleComboGame({
        gameSlug: 'castle-combo',
        playerNames,
        playerIds,
        scores,
        totals,
      });

      expect(id).toBe('castle-id');
      expect(batch.set).toHaveBeenCalledWith(
        jasmine.anything(),
        jasmine.objectContaining({
          playerNames,
          playerIds,
          totals,
          winnerName: `Player ${playerCount}`,
          winnerPlayerId: playerIds[playerCount - 1],
        }),
      );
      expect(batch.set.calls.argsFor(0)[1].scores).toBeUndefined();
      expect(batch.set).toHaveBeenCalledTimes(playerCount + 1);
      scores.forEach((score, index) => {
        expect(batch.set.calls.argsFor(index + 1)[1]).toEqual({
          score, index, total: totals[index], createdAt: { timestamp: true },
        });
      });
      expect(batch.commit).toHaveBeenCalled();
      expect(analytics.saved).toHaveBeenCalledOnceWith('castle-combo');
    });
  });

  it('does not track a game when a write fails', async () => {
    (firebaseFirestoreApi.addDoc as jasmine.Spy).and.rejectWith(new Error('write failed'));
    await expectAsync(TestBed.inject(GameRecordsService).saveLostCitiesGame(lostCitiesGame(1, 0)))
      .toBeRejectedWithError('write failed');
    expect(analytics.saved).not.toHaveBeenCalled();
  });

  it('does not track a game when a batch commit fails', async () => {
    const batch = jasmine.createSpyObj('batch', ['set', 'commit']);
    batch.commit.and.rejectWith(new Error('commit failed'));
    spyOn(firebaseFirestoreApi, 'doc').and.returnValue({ id: 'castle-id' } as never);
    spyOn(firebaseFirestoreApi, 'writeBatch').and.returnValue(batch);
    await expectAsync(TestBed.inject(GameRecordsService).saveCastleComboGame({
      gameSlug: 'castle-combo', playerNames: ['A'], playerIds: [null],
      scores: [{ cardScores: Array(9).fill(0), keys: 0, gold: 0 }], totals: [0],
    })).toBeRejectedWithError('commit failed');
    expect(analytics.saved).not.toHaveBeenCalled();
  });

  it('saves a tied Castle Combo game without a winner player ID', async () => {
    const batch = jasmine.createSpyObj('batch', ['set', 'commit']);
    batch.commit.and.resolveTo();
    spyOn(firebaseFirestoreApi, 'doc').and.returnValue({ id: 'castle-id' } as never);
    spyOn(firebaseFirestoreApi, 'writeBatch').and.returnValue(batch);
    const score = { cardScores: Array(9).fill(0), keys: 0, gold: 0 };

    await TestBed.inject(GameRecordsService).saveCastleComboGame({
      gameSlug: 'castle-combo', playerNames: ['A', 'B'], playerIds: ['a', 'b'],
      scores: [score, score], totals: [0, 0],
    });

    expect(batch.set.calls.argsFor(0)[1]).toEqual(jasmine.objectContaining({
      winnerName: 'Tie', winnerPlayerId: null,
    }));
  });

  it('requires authentication before saving Castle Combo', async () => {
    authUser.set(null);
    const service = TestBed.inject(GameRecordsService);

    await expectAsync(service.saveCastleComboGame({
      gameSlug: 'castle-combo',
      playerNames: ['Solo'],
      playerIds: [null],
      scores: [{ cardScores: Array(9).fill(0), keys: 0, gold: 0 }],
      totals: [0],
    })).toBeRejectedWithError('Sign in before saving a game.');
  });

  it('returns an empty history for signed-out users', async () => {
    authUser.set(null);
    const service = TestBed.inject(GameRecordsService);

    expect(await service.gamesForRatings()).toEqual([]);
    expect(firebaseFirestoreApi.getDocs).not.toHaveBeenCalled();
  });

  for (const [slug, counts] of [
    ['lost-cities', [2]],
    ['sea-salt-paper', [2, 3, 4]],
    ['castle-combo', [1, 2, 3, 4]],
    ['concordia', [2, 3, 4, 5]],
  ] as [GameSlug, number[]][]) {
    for (const count of counts) {
      it(`lists all scores for ${count}-player ${slug} using only the owner's summaries`, async () => {
        const names = Array.from({ length: count }, (_, index) => `Player ${index}`);
        const scores = names.map((_, index) => index - 1);
        const totals = slug === 'lost-cities' ? { player1: scores[0], player2: scores[1] } : scores;
        const timestamp = Timestamp.fromDate(new Date('2026-01-01'));
        (firebaseFirestoreApi.getDocs as jasmine.Spy).and.resolveTo({
          docs: [{ id: 'one', data: () => ({
            playerNames: names, playerIds: names.map((_, index) => index === 0 ? 'saved-player' : null),
            totals, completedAt: timestamp,
          }) }],
        });
        const getDoc = spyOn(firebaseFirestoreApi, 'getDoc');
        const entries = await TestBed.inject(GameRecordsService).leaderboard(slug);
        expect(firebaseFirestoreApi.collection).toHaveBeenCalledWith(jasmine.anything(), 'users', 'user-1', 'games');
        expect(firebaseFirestoreApi.where).toHaveBeenCalledWith('gameSlug', '==', slug);
        expect(firebaseFirestoreApi.query).toHaveBeenCalledWith(
          jasmine.objectContaining({ path: 'games' }), jasmine.objectContaining({ filter: true }),
        );
        expect(getDoc).not.toHaveBeenCalled();
        expect(entries.map((entry) => entry.score)).toEqual([...scores].reverse());
        expect(entries.map((entry) => entry.playerName)).toEqual([...names].reverse());
      });
    }
  }

  it('includes repeated temporary names and both legacy and current Castle Combo records', async () => {
    const timestamp = Timestamp.fromDate(new Date('2026-01-01'));
    (firebaseFirestoreApi.getDocs as jasmine.Spy).and.resolveTo({
      docs: [
        { id: 'legacy', data: () => ({ playerNames: ['Alex'], totals: [10], scores: [{}], completedAt: timestamp }) },
        { id: 'current', data: () => ({ playerNames: ['Alex'], totals: [20], playerIds: [null], completedAt: timestamp }) },
      ],
    });
    const entries = await TestBed.inject(GameRecordsService).leaderboard('castle-combo');
    expect(entries.map(({ gameId, playerName, score }) => ({ gameId, playerName, score }))).toEqual([
      { gameId: 'current', playerName: 'Alex', score: 20 },
      { gameId: 'legacy', playerName: 'Alex', score: 10 },
    ]);
  });

  it('rejects signed-out or malformed leaderboard reads instead of returning partial scores', async () => {
    const service = TestBed.inject(GameRecordsService);
    authUser.set(null);
    await expectAsync(service.leaderboard('lost-cities')).toBeRejectedWithError('Sign in before loading a leaderboard.');
    expect(firebaseFirestoreApi.getDocs).not.toHaveBeenCalled();
    authUser.set({ uid: 'user-1' });
    const timestamp = Timestamp.fromDate(new Date('2026-01-01'));
    for (const data of [
      { playerNames: ['A', 'B'], totals: { player1: 1 }, completedAt: timestamp },
      { playerNames: ['A', 'B'], totals: { player1: 1, player2: 'bad' }, completedAt: timestamp },
      { playerNames: ['A', 'B'], totals: [1, 2], completedAt: timestamp },
      { playerNames: ['A', 'B'], totals: { player1: 1, player2: 2 } },
    ]) {
      (firebaseFirestoreApi.getDocs as jasmine.Spy).and.resolveTo({ docs: [{ id: 'bad', data: () => data }] });
      await expectAsync(service.leaderboard('lost-cities')).toBeRejected();
    }
  });

  it('loads recent games with one limited query and no score sheets', async () => {
    const limit = spyOn(firebaseFirestoreApi, 'limit').and.returnValue({ limit: true } as never);
    const getDoc = spyOn(firebaseFirestoreApi, 'getDoc');
    const played = new Date(2026, 0, 2);
    (firebaseFirestoreApi.getDocs as jasmine.Spy).and.resolveTo({ docs: [{
      id: 'recent', data: () => ({ gameSlug: 'azul', totals: [3, 2], completedAt: Timestamp.fromDate(played), createdAt: Timestamp.fromDate(played) }),
    }] });
    const service = TestBed.inject(GameRecordsService);
    const games = await service.recentGames(50);
    expect(limit).toHaveBeenCalledWith(50);
    expect(getDoc).not.toHaveBeenCalled();
    expect(games[0]).toEqual(jasmine.objectContaining({ id: 'recent', gameSlug: 'azul', completedAt: played }));

    authUser.set(null);
    expect(await service.recentGames(50)).toEqual([]);
  });

  for (const [gameSlug, extra] of [
    ['concordia', { praefectusHolder: 0 }],
    ['dominion', { turns: [8, 10] }],
    ['castle-combo', {}],
    ['azul', { tieBreaks: [1, 0] }],
    ['castles-of-burgundy', { emptySpaces: [2, 3], finalTurnOrders: [1, 2] }],
  ] as const) {
    it(`rates and lists ${gameSlug} games without reading their score sheets`, async () => {
      const now = Timestamp.fromDate(new Date('2026-01-01'));
      (firebaseFirestoreApi.getDocs as jasmine.Spy).and.resolveTo({ docs: [{ id: 'game', ref: {}, data: () => ({
        gameSlug, playerNames: ['A', 'B'], playerIds: ['a', 'b'], totals: gameSlug === 'castle-combo' ? [21, 20] : [20, 20],
        completedAt: now, createdAt: now, ...extra,
      }) }] });
      const getDoc = spyOn(firebaseFirestoreApi, 'getDoc');
      const service = TestBed.inject(GameRecordsService);
      expect(calculatePlayerRatings(await service.gamesForRatings()).get('a')!.overall).toBeGreaterThan(1000);
      expect((await service.summaries())[0].id).toBe('game');
      expect(getDoc).not.toHaveBeenCalled();
      expect(firebaseFirestoreApi.getDocs).toHaveBeenCalledTimes(1);
    });
  }

  describe('after a page reload', () => {
    const at = (seconds: number) => new Timestamp(seconds, 0);
    const game = (id: string, seconds: number, gameSlug = 'skyjo') => ({ id, data: () => ({
      gameSlug, playerNames: ['A', 'B'], playerIds: [null, null], totals: [1, 2], completedAt: at(seconds), createdAt: at(seconds),
      roundScores: [1, 2], roundEnders: [0],
    }) });
    const reload = () => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({ providers: [
        { provide: AuthService, useValue: { user: authUser.asReadonly() } }, { provide: AnalyticsService, useValue: analytics },
      ] });
      return TestBed.inject(GameRecordsService);
    };
    let getDocs: jasmine.Spy;

    beforeEach(async () => {
      getDocs = firebaseFirestoreApi.getDocs as jasmine.Spy;
      getDocs.and.resolveTo({ docs: [game('b', 2), game('a', 1, 'wizard')] });
      await TestBed.inject(GameRecordsService).summaries();
      getDocs.calls.reset();
      (firebaseFirestoreApi.where as jasmine.Spy).calls.reset();
    });

    it('asks only for new games, on every page', async () => {
      getDocs.and.resolveTo({ docs: [game('c', 3), game('b', 2)] });
      const service = reload();
      expect((await service.summaries()).map(({ id }) => id)).toEqual(['c', 'b', 'a']);
      expect(firebaseFirestoreApi.where).toHaveBeenCalledOnceWith('completedAt', '>=', at(2));
      expect((await service.recentGames(2)).map(({ id }) => id)).toEqual(['c', 'b']);
      expect((await service.leaderboard('wizard')).map(({ gameId }) => gameId)).toEqual(['a', 'a']);
      await service.gamesForRatings();
      expect(getDocs).toHaveBeenCalledTimes(1);

      getDocs.and.resolveTo({ docs: [game('c', 3)] });
      expect((await reload().summaries()).map(({ id }) => id)).toEqual(['c', 'b', 'a']);
      expect(firebaseFirestoreApi.where).toHaveBeenCalledWith('completedAt', '>=', at(3));
    });

    it('reads everything again when the newest known game is gone', async () => {
      getDocs.and.returnValues(Promise.resolve({ docs: [] }), Promise.resolve({ docs: [game('a', 1)] }));
      expect((await reload().summaries()).map(({ id }) => id)).toEqual(['a']);
      expect(getDocs).toHaveBeenCalledTimes(2);
    });

    it('shows the known games offline, and asks again once online', async () => {
      getDocs.and.resolveTo({ docs: [], metadata: { fromCache: true } });
      const service = reload();
      expect((await service.summaries()).length).toBe(2);
      getDocs.and.resolveTo({ docs: [game('c', 3), game('b', 2)] });
      expect((await service.summaries()).length).toBe(3);
    });

    it('never uses the games of another account', async () => {
      authUser.set({ uid: 'user-2' });
      getDocs.and.resolveTo({ docs: [] });
      expect(await reload().summaries()).toEqual([]);
      expect(firebaseFirestoreApi.where).not.toHaveBeenCalled();
    });

    it('does not keep games of someone who signed out while they loaded', async () => {
      localStorage.removeItem(GAME_STORE_KEY);
      getDocs.and.callFake(async () => { authUser.set(null); return { docs: [game('b', 2)] }; });
      await reload().summaries();
      expect(localStorage.getItem(GAME_STORE_KEY)).toBeNull();
    });
  });

  it('does not keep an empty answer given without a connection', async () => {
    const getDocs = (firebaseFirestoreApi.getDocs as jasmine.Spy).and.resolveTo({ docs: [], metadata: { fromCache: true } });
    const service = TestBed.inject(GameRecordsService);
    await service.summaries();
    await service.summaries();
    expect(getDocs).toHaveBeenCalledTimes(2);
    expect(localStorage.getItem(GAME_STORE_KEY)).toBeNull();
  });

  it('reads an opened game once', async () => {
    const now = Timestamp.fromDate(new Date());
    spyOn(firebaseFirestoreApi, 'doc').and.returnValue({} as never);
    const getDoc = spyOn(firebaseFirestoreApi, 'getDoc').and.resolveTo({ id: 'one', exists: () => true, data: () => ({
      gameSlug: 'castle-combo', scores: [], playerNames: ['A'], completedAt: now, createdAt: now,
    }) } as never);
    const service = TestBed.inject(GameRecordsService);
    await service.game('one');
    await service.game('one');
    expect(getDoc).toHaveBeenCalledTimes(1);
  });

  it('reads the games again after a save, a failure, five minutes or an account change', async () => {
    const getDocs = firebaseFirestoreApi.getDocs as jasmine.Spy;
    const now = spyOn(Date, 'now').and.returnValue(0);
    const service = TestBed.inject(GameRecordsService);
    getDocs.and.rejectWith(new Error('offline'));
    await expectAsync(service.summaries()).toBeRejected();
    getDocs.and.resolveTo({ docs: [] });
    await service.summaries();
    await service.summaries();
    expect(getDocs).toHaveBeenCalledTimes(2);
    now.and.returnValue(300_000);
    await service.summaries();
    expect(getDocs).toHaveBeenCalledTimes(3);
    authUser.set({ uid: 'user-2' });
    await service.summaries();
    expect(getDocs).toHaveBeenCalledTimes(4);
    (firebaseFirestoreApi.addDoc as jasmine.Spy).and.resolveTo({ id: 'new' });
    await service.saveRoundSheetGame({
      gameSlug: 'skyjo', playerNames: ['A', 'B'], playerIds: [null, null], roundScores: [{ scores: [100, 20], ender: 1 }],
    });
    await service.summaries();
    expect(getDocs).toHaveBeenCalledTimes(5);
  });

  it('hydrates new Castle Combo scores and preserves legacy inline scores', async () => {
    const now = Timestamp.fromDate(new Date('2026-01-01'));
    const scores = [
      { cardScores: Array(9).fill(1), keys: 2, gold: 3 },
      { cardScores: Array(9).fill(2), keys: 1, gold: 0 },
    ];
    (firebaseFirestoreApi.getDocs as jasmine.Spy).and.resolveTo({
      docs: [
        { id: 'new', ref: {}, data: () => ({
          gameSlug: 'castle-combo', playerNames: ['A', 'B'], playerIds: ['a', null], totals: [20, 20], completedAt: now, createdAt: now,
        }) },
        { id: 'legacy', data: () => ({
          gameSlug: 'castle-combo', playerNames: ['A', 'B'], playerIds: ['a', null], totals: [20, 20], scores, completedAt: now, createdAt: now,
        }) },
      ],
    });
    spyOn(firebaseFirestoreApi, 'doc').and.callFake((...args: unknown[]) => ({ index: Number(args.at(-1)) }) as never);
    spyOn(firebaseFirestoreApi, 'getDoc').and.callFake(async (ref: unknown) => ({
      exists: () => true, data: () => ({ score: scores[(ref as { index: number }).index] }),
    }) as never);

    const games = await TestBed.inject(GameRecordsService).gamesForRatings();
    expect(games[0].gameSlug === 'castle-combo' && 'scores' in games[0] && games[0].scores).toEqual(scores);
    expect(games[1].gameSlug === 'castle-combo' && 'scores' in games[1] && games[1].scores).toEqual(scores);
    expect(firebaseFirestoreApi.getDoc).toHaveBeenCalledTimes(2);
    for (const game of games) {
      expect(calculatePlayerRatings([game]).get('a')!.overall).toBe(1016);
    }
  });

  it('reports a missing Castle Combo score instead of returning incomplete history', async () => {
    const now = Timestamp.fromDate(new Date('2026-01-01'));
    (firebaseFirestoreApi.getDocs as jasmine.Spy).and.resolveTo({
      docs: [{ id: 'castle', ref: {}, data: () => ({
        gameSlug: 'castle-combo', playerNames: ['A', 'B'], totals: [20, 20], completedAt: now, createdAt: now,
      }) }],
    });
    spyOn(firebaseFirestoreApi, 'doc').and.returnValue({} as never);
    spyOn(firebaseFirestoreApi, 'getDoc').and.resolveTo({ exists: () => false } as never);
    await expectAsync(TestBed.inject(GameRecordsService).gamesForRatings()).toBeRejectedWithError('A saved score sheet is missing.');
  });

  it('hydrates both stored game formats and converts timestamps', async () => {
    const service = TestBed.inject(GameRecordsService);
    const completedAt = new Date('2026-01-01T10:00:00Z');
    const createdAt = new Date('2026-01-01T09:00:00Z');
    (firebaseFirestoreApi.getDocs as jasmine.Spy).and.resolveTo({
      docs: [
        {
          id: 'lost-id',
          data: () => ({
            gameSlug: 'lost-cities',
            playerNames: ['Ada', 'Grace'],
            roundScores: [{ player1: 1, player2: 2 }],
            completedAt: Timestamp.fromDate(completedAt),
            createdAt: Timestamp.fromDate(createdAt),
          }),
        },
        {
          id: 'sea-id',
          data: () => ({
            gameSlug: 'sea-salt-paper',
            playerNames: ['Ada', 'Grace'],
            roundScores: [{ scores: [40, 20] }],
            completedAt: Timestamp.fromDate(completedAt),
            createdAt: Timestamp.fromDate(createdAt),
          }),
        },
      ],
    });

    const games = await service.gamesForRatings();

    expect(games[0].id).toBe('lost-id');
    expect(games[0].completedAt).toEqual(completedAt);
    expect(games[1].gameSlug).toBe('sea-salt-paper');
    if (games[1].gameSlug === 'sea-salt-paper') {
      expect('roundScores' in games[1] && games[1].roundScores).toEqual([[40, 20]]);
    }
    expect(games[1].createdAt).toEqual(createdAt);
  });

  describe('with a forfeit', () => {
    const completedAt = Timestamp.fromDate(new Date('2026-01-01'));
    const record = {
      gameSlug: 'skyjo', playerNames: ['Ada', 'Mia', 'Sam'], playerIds: ['ada', null, null], forfeited: [0], places: [3, 1, 2],
      totals: [2, 40, 105], winnerIndex: 1, winnerName: 'Mia', winnerPlayerId: null, completedAt, createdAt: completedAt,
    };

    it('saves one document with the winner that the places name', async () => {
      const addDoc = (firebaseFirestoreApi.addDoc as jasmine.Spy).and.resolveTo({ id: 'new' });
      const service = TestBed.inject(GameRecordsService);
      const game = { gameSlug: 'azul' as const, playerNames: ['Ada', 'Mia'], playerIds: ['ada', 'mia'], forfeited: [0], places: [2, 1], totals: [null, 7] };
      await service.saveForfeitedGame(game);
      expect(addDoc.calls.mostRecent().args[1]).toEqual(jasmine.objectContaining({ ...game, winnerIndex: 1, winnerName: 'Mia', winnerPlayerId: 'mia' }));
      await service.saveForfeitedGame({ ...game, playerNames: ['Ada', 'Mia', 'Sam'], playerIds: [null, null, null], places: [3, 1, 1], totals: [1, 2, 2] });
      expect(addDoc.calls.mostRecent().args[1]).toEqual(jasmine.objectContaining({ winnerIndex: null, winnerName: 'Tie', winnerPlayerId: null }));
      authUser.set(null);
      await expectAsync(service.saveForfeitedGame(game)).toBeRejectedWithError('Sign in before saving a game.');
    });

    it('leaves scores that are not final out of the leaderboard', async () => {
      const lost = { ...record, gameSlug: 'lost-cities' };
      (firebaseFirestoreApi.getDocs as jasmine.Spy).and.resolveTo({ docs: [
        { id: 'three', data: () => record }, { id: 'over', data: () => ({ ...record, forfeited: [0, 2], totals: [null, 0, null] }) },
      ] });
      const entries = await TestBed.inject(GameRecordsService).leaderboard('skyjo');
      expect(entries.map(({ playerName, score }) => [playerName, score])).toEqual([['Mia', 40], ['Sam', 105]]);
      (firebaseFirestoreApi.getDocs as jasmine.Spy).and.resolveTo({ docs: [{ id: 'two', data: () => ({ ...lost, playerNames: ['Ada', 'Mia'], totals: [3, 4] }) }] });
      expect(await TestBed.inject(GameRecordsService).leaderboard('lost-cities')).toEqual([]);
    });

    for (const gameSlug of ['azul', 'castles-of-burgundy', 'sea-salt-paper', 'skyjo']) {
      it(`reads ${gameSlug} without looking for its score sheets`, async () => {
        (firebaseFirestoreApi.getDocs as jasmine.Spy).and.resolveTo({ docs: [{ id: 'game', data: () => ({ ...record, gameSlug }) }] });
        spyOn(firebaseFirestoreApi, 'doc').and.returnValue({} as never);
        const getDoc = spyOn(firebaseFirestoreApi, 'getDoc').and.resolveTo({ id: 'game', exists: () => true, data: () => ({ ...record, gameSlug }) } as never);
        const service = TestBed.inject(GameRecordsService);
        expect((await service.gamesForRatings()).map(({ id }) => id)).toEqual(['game']);
        expect(getDoc).not.toHaveBeenCalled();
        expect(await service.game('game')).toEqual(jasmine.objectContaining({ id: 'game', totals: record.totals }) as never);
        expect(getDoc).toHaveBeenCalledTimes(1);
      });
    }
  });
});
