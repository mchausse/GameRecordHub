import { Injectable, inject } from '@angular/core';
import { QueryConstraint, Timestamp } from 'firebase/firestore';

import { AuthService } from '../auth/auth.service';
import { AnalyticsService } from '../analytics/analytics.service';
import { firebaseFirestoreApi, firestore } from '../firebase/firebase';
import { GameSummary } from './game-outcome';
import { NewForfeitedGame, SavedForfeitedGame, finalScoreSeats, forfeitWinner } from './forfeits';
import { StoredGame, gameStore } from './game-store';
import { LostCitiesExpeditionCount, LostCitiesRound, SavedLostCitiesGame, expeditionsForCount, scoreExpedition } from '../../features/lost-cities/lost-cities.models';
import { SavedSeaSaltPaperGame, StoredSeaSaltRound, determineWinnerIndex, fromStoredSeaSaltRounds, toStoredSeaSaltRounds } from '../../features/sea-salt-paper/sea-salt-paper.models';
import { SavedCastleComboGame, determineCastleComboWinner } from '../../features/castle-combo/castle-combo.models';
import { ConcordiaPlayerScore, SavedConcordiaGame, determineConcordiaWinner } from '../../features/concordia/concordia.models';
import { SavedBurgundyGame } from '../../features/castles-of-burgundy/castles-of-burgundy.models';
import { SavedDominionGame, determineDominionWinner, dominionTotal, isValidDominionScore } from '../../features/dominion/dominion.models';
import { SavedRoundSheetGame, StoredRounds, ROUND_SHEETS, completedPhases, fromStoredRounds, isRoundSheetComplete, isRoundSheetSlug, roundSheetWinner, roundTotals, toStoredRounds, validRounds } from '../../features/round-sheets/round-sheets.models';
import { SCORE_SHEETS, SavedScoreSheetGame, isScoreSheetSlug, scoreSheetIssue, scoreSheetLeaderIndex, scoreSheetTotal, scoreSheetWinner, validScoreSheetScore } from '../../features/score-sheets/score-sheets.models';

export type NewLostCitiesGame = Omit<SavedLostCitiesGame, 'id' | 'completedAt' | 'createdAt' | 'winnerName' | 'winnerPlayerId' | 'ownerUid' | 'expeditionCount'> & {
  expeditionCount: LostCitiesExpeditionCount;
};
export type NewSeaSaltPaperGame = Omit<SavedSeaSaltPaperGame, 'id' | 'completedAt' | 'createdAt' | 'winnerName' | 'winnerPlayerId' | 'ownerUid'>;
export type NewCastleComboGame = Omit<SavedCastleComboGame, 'id' | 'completedAt' | 'createdAt' | 'winnerName' | 'winnerPlayerId' | 'ownerUid'>;
export type NewConcordiaGame = Omit<SavedConcordiaGame, 'id' | 'completedAt' | 'createdAt' | 'winnerName' | 'winnerPlayerId' | 'winnerIndex' | 'ownerUid'>;
export type NewDominionGame = Omit<SavedDominionGame, 'id' | 'completedAt' | 'createdAt' | 'winnerName' | 'winnerPlayerId' | 'winnerIndex' | 'tied' | 'turns' | 'ownerUid'>;
export type NewScoreSheetGame = Pick<SavedScoreSheetGame, 'gameSlug' | 'playerNames' | 'playerIds' | 'scores'>;
export type NewRoundSheetGame = Pick<SavedRoundSheetGame, 'gameSlug' | 'playerNames' | 'playerIds' | 'roundScores'>;
/** A game with a complete score sheet. */
export type PlayedGame = SavedLostCitiesGame | SavedSeaSaltPaperGame | SavedCastleComboGame | SavedConcordiaGame | SavedBurgundyGame | SavedDominionGame | SavedScoreSheetGame | SavedRoundSheetGame;
export type SavedGame = PlayedGame | SavedForfeitedGame;
export type GameSlug = PlayedGame['gameSlug'];
export interface LeaderboardEntry {
  gameId: string;
  playerIndex: number;
  playerName: string;
  score: number;
  completedAt: Date;
}

/** Games saved on another device show up after this, or after reloading the page. */
const CACHE_TIME = 300_000;

/** The scores that ratings need, when the game's own document already has them. */
function storedTieBreaks(data: Record<string, unknown>): unknown[] | null {
  if (isScoreSheetSlug(data['gameSlug'] as string) && Array.isArray(data['tieBreaks'])) {
    return data['tieBreaks'].map((tieBreak) => ({ tieBreak }));
  }
  const { emptySpaces, finalTurnOrders } = data;
  if (data['gameSlug'] === 'castles-of-burgundy' && Array.isArray(emptySpaces) && Array.isArray(finalTurnOrders)) {
    return emptySpaces.map((spaces, index) => ({ emptySpaces: spaces, finalTurnOrder: finalTurnOrders[index] }));
  }
  return null;
}

@Injectable({ providedIn: 'root' })
export class GameRecordsService {
  private readonly auth = inject(AuthService);
  private readonly analytics = inject(AnalyticsService);
  private readonly cache = new Map<string, { at: number; value: Promise<unknown> }>();

  /** Call after any change to the saved games, so the next page reads them again. */
  forget(): void {
    this.cache.clear();
  }

  private saved(slug: GameSlug): void {
    this.forget();
    this.analytics.saved(slug);
  }

  /** Keeps games for a few minutes, so moving between pages does not read a whole history each time. */
  private cached<T>(uid: string, key: string, load: () => Promise<T>): Promise<T> {
    const name = `${uid}/${key}`;
    const found = this.cache.get(name);
    if (found && Date.now() - found.at < CACHE_TIME) return found.value as Promise<T>;
    const value = load();
    const entry = { at: Date.now(), value };
    this.cache.set(name, entry);
    // A failure is never kept, so the next visit tries again.
    value.catch(() => { if (this.cache.get(name) === entry) this.cache.delete(name); });
    return value;
  }

  /** Any game in which someone gave up: one document without score sheets, which may be incomplete. */
  async saveForfeitedGame(game: NewForfeitedGame): Promise<string> {
    const user = this.auth.user();
    if (!user) throw new Error('Sign in before saving a game.');
    const winnerIndex = forfeitWinner(game.places);
    const reference = await firebaseFirestoreApi.addDoc(
      firebaseFirestoreApi.collection(firestore, 'users', user.uid, 'games'), {
        ...game, ownerUid: user.uid, winnerIndex,
        winnerName: winnerIndex === null ? 'Tie' : game.playerNames[winnerIndex],
        winnerPlayerId: winnerIndex === null ? null : game.playerIds[winnerIndex],
        createdAt: firebaseFirestoreApi.serverTimestamp(), completedAt: firebaseFirestoreApi.serverTimestamp(),
      });
    this.saved(game.gameSlug);
    return reference.id;
  }

  async saveScoreSheetGame(game: NewScoreSheetGame): Promise<string> {
    const user = this.auth.user();
    if (!user) throw new Error('Sign in before saving a game.');
    const count = game.playerNames.length;
    const definition = SCORE_SHEETS[game.gameSlug];
    const ids = game.playerIds.filter((id): id is string => id !== null);
    if (count < definition.minPlayers || count > definition.maxPlayers
      || game.playerIds.length !== count || game.scores.length !== count
      || game.playerNames.some((name) => !name.trim() || name.length > 50)
      || new Set(ids).size !== ids.length
      || !game.scores.every((score) => validScoreSheetScore(game.gameSlug, score))
      || scoreSheetIssue(game.gameSlug, game.scores)) {
      throw new Error('Correct the invalid score fields.');
    }
    const winnerIndex = scoreSheetWinner(game.gameSlug, game.scores);
    const reference = firebaseFirestoreApi.doc(firebaseFirestoreApi.collection(firestore, 'users', user.uid, 'games'));
    const batch = firebaseFirestoreApi.writeBatch(firestore);
    const { scores, ...summary } = game;
    const totals = scores.map((score) => scoreSheetTotal(game.gameSlug, score));
    batch.set(reference, {
      ...summary, ownerUid: user.uid, totals, tieBreaks: scores.map((score) => score.tieBreak),
      leaderIndex: scoreSheetLeaderIndex(game.gameSlug, game.scores),
      winnerIndex,
      winnerName: count === 1 ? 'Solo' : winnerIndex === null ? 'Tie' : game.playerNames[winnerIndex],
      winnerPlayerId: winnerIndex === null ? null : game.playerIds[winnerIndex],
      createdAt: firebaseFirestoreApi.serverTimestamp(), completedAt: firebaseFirestoreApi.serverTimestamp(),
    });
    scores.forEach((score, index) => batch.set(firebaseFirestoreApi.doc(reference, 'scores', String(index)), {
      score, index, total: totals[index], createdAt: firebaseFirestoreApi.serverTimestamp(),
    }));
    await batch.commit();
    this.saved(game.gameSlug);
    return reference.id;
  }

  /** Up to ten players: one document, so the security rules stay within their limit of document reads. */
  async saveRoundSheetGame(game: NewRoundSheetGame): Promise<string> {
    const user = this.auth.user();
    if (!user) throw new Error('Sign in before saving a game.');
    const count = game.playerNames.length;
    const { minPlayers, maxPlayers } = ROUND_SHEETS[game.gameSlug];
    const ids = game.playerIds.filter((id): id is string => id !== null);
    if (count < minPlayers || count > maxPlayers || game.playerIds.length !== count
      || game.playerNames.some((name) => !name.trim() || name.length > 50)
      || new Set(ids).size !== ids.length || !validRounds(game.gameSlug, game.roundScores, count)) {
      throw new Error('Correct the invalid score fields.');
    }
    const totals = roundTotals(game.gameSlug, game.roundScores);
    const phases = completedPhases(game.gameSlug, game.roundScores);
    if (!isRoundSheetComplete(game.gameSlug, totals, game.roundScores.length, phases)) throw new Error('Correct the invalid score fields.');
    const winnerIndex = roundSheetWinner(game.gameSlug, totals, phases);
    const reference = await firebaseFirestoreApi.addDoc(
      firebaseFirestoreApi.collection(firestore, 'users', user.uid, 'games'), {
        ...game, ...toStoredRounds(game.roundScores), ownerUid: user.uid, totals, ...(phases ? { phases } : {}), winnerIndex,
        winnerName: winnerIndex === null ? 'Tie' : game.playerNames[winnerIndex],
        winnerPlayerId: winnerIndex === null ? null : game.playerIds[winnerIndex],
        createdAt: firebaseFirestoreApi.serverTimestamp(), completedAt: firebaseFirestoreApi.serverTimestamp(),
      });
    this.saved(game.gameSlug);
    return reference.id;
  }

  async saveLostCitiesGame(game: NewLostCitiesGame): Promise<string> {
    const user = this.auth.user();
    if (!user) throw new Error('Sign in before saving a game.');

    const winnerIndex = game.totals.player1 === game.totals.player2
      ? -1
      : game.totals.player1 > game.totals.player2 ? 0 : 1;
    const winnerName = winnerIndex === -1
      ? 'Tie'
      : game.playerNames[winnerIndex];
    const playerIds: [string | null, string | null] = game.playerIds ?? [null, null];
    const { rounds, ...summary } = game;
    const collection = firebaseFirestoreApi.collection(firestore, 'users', user.uid, 'games');
    const data = {
      ...summary,
      ...(rounds ? { hasDetails: true } : {}),
      playerIds,
      ownerUid: user.uid,
      winnerName,
      winnerPlayerId: winnerIndex === -1 ? null : playerIds[winnerIndex],
      createdAt: firebaseFirestoreApi.serverTimestamp(),
      completedAt: firebaseFirestoreApi.serverTimestamp(),
    };
    let id: string;
    if (rounds) {
      const reference = firebaseFirestoreApi.doc(collection);
      const batch = firebaseFirestoreApi.writeBatch(firestore);
      batch.set(reference, data);
      rounds.forEach((round, roundIndex) => {
        (['player1', 'player2'] as const).forEach((player, playerIndex) => {
          const index = roundIndex * 2 + playerIndex;
          batch.set(firebaseFirestoreApi.doc(reference, 'details', String(index)), {
            index, expeditions: round[player],
          });
        });
      });
      await batch.commit();
      id = reference.id;
    } else {
      id = (await firebaseFirestoreApi.addDoc(collection, data)).id;
    }
    this.saved('lost-cities');
    return id;
  }

  async saveSeaSaltPaperGame(game: NewSeaSaltPaperGame): Promise<string> {
    const user = this.auth.user();
    if (!user) throw new Error('Sign in before saving a game.');

    const winnerIndex = determineWinnerIndex(game.roundScores);
    const winnerName = winnerIndex === null ? 'Tie' : game.playerNames[winnerIndex];
    const playerIds = game.playerIds ?? game.playerNames.map(() => null);
    const reference = await firebaseFirestoreApi.addDoc(
      firebaseFirestoreApi.collection(firestore, 'users', user.uid, 'games'), {
      ...game,
      playerIds,
      roundScores: toStoredSeaSaltRounds(game.roundScores),
      ownerUid: user.uid,
      winnerName,
      winnerPlayerId: winnerIndex === null ? null : playerIds[winnerIndex] ?? null,
      createdAt: firebaseFirestoreApi.serverTimestamp(),
      completedAt: firebaseFirestoreApi.serverTimestamp(),
    });
    this.saved('sea-salt-paper');
    return reference.id;
  }

  async saveCastleComboGame(game: NewCastleComboGame): Promise<string> {
    const user = this.auth.user();
    if (!user) throw new Error('Sign in before saving a game.');

    const winnerIndex = determineCastleComboWinner(game.scores);
    const winnerName = winnerIndex === null ? 'Tie' : game.playerNames[winnerIndex];
    const playerIds = game.playerIds ?? game.playerNames.map(() => null);
    const reference = firebaseFirestoreApi.doc(firebaseFirestoreApi.collection(firestore, 'users', user.uid, 'games'));
    const batch = firebaseFirestoreApi.writeBatch(firestore);
    const { scores, ...summary } = game;
    batch.set(reference, {
        ...summary,
        playerIds,
        ownerUid: user.uid,
        winnerName,
        winnerPlayerId: winnerIndex === null ? null : playerIds[winnerIndex] ?? null,
        createdAt: firebaseFirestoreApi.serverTimestamp(),
        completedAt: firebaseFirestoreApi.serverTimestamp(),
      });
    scores.forEach((score, index) => {
      batch.set(firebaseFirestoreApi.doc(reference, 'scores', String(index)), {
        score, index, total: game.totals[index], createdAt: firebaseFirestoreApi.serverTimestamp(),
      });
    });
    await batch.commit();
    this.saved('castle-combo');
    return reference.id;
  }

  async saveConcordiaGame(game: NewConcordiaGame): Promise<string> {
    const user = this.auth.user();
    if (!user) throw new Error('Sign in before saving a game.');
    const winnerIndex = determineConcordiaWinner(game.totals, game.praefectusHolder);
    const reference = firebaseFirestoreApi.doc(firebaseFirestoreApi.collection(firestore, 'users', user.uid, 'games'));
    const batch = firebaseFirestoreApi.writeBatch(firestore);
    const { scores, calculatedScores, ...summary } = game;
    batch.set(reference, {
        ...summary,
        ...(calculatedScores ? { hasInputs: true } : {}),
        ownerUid: user.uid,
        winnerIndex,
        winnerName: game.playerNames[winnerIndex],
        winnerPlayerId: game.playerIds[winnerIndex],
        createdAt: firebaseFirestoreApi.serverTimestamp(),
        completedAt: firebaseFirestoreApi.serverTimestamp(),
      });
    scores.forEach((score, index) => {
      batch.set(firebaseFirestoreApi.doc(reference, 'scores', String(index)), {
        score, index, baseTotal: game.totals[index] - (game.concordiaHolder === index ? 7 : 0),
        createdAt: firebaseFirestoreApi.serverTimestamp(),
      });
      if (calculatedScores) {
        batch.set(firebaseFirestoreApi.doc(reference, 'inputs', String(index)), { index, input: calculatedScores[index] });
      }
    });
    await batch.commit();
    this.saved('concordia');
    return reference.id;
  }

  async saveDominionGame(game: NewDominionGame): Promise<string> {
    const user = this.auth.user();
    if (!user) throw new Error('Sign in before saving a game.');
    const count = game.playerNames.length;
    if (count < 2 || count > 4 || game.playerIds.length !== count || game.scores.length !== count
      || game.totals.length !== count || game.playerNames.some((name) => !name.trim() || name.length > 50)
      || !game.scores.every(isValidDominionScore)
      || game.totals.some((total, index) => total !== dominionTotal(game.scores[index]))) {
      throw new Error('Correct the invalid score fields.');
    }
    const winner = determineDominionWinner(game.scores);
    if (!winner) throw new Error('Enter turns for players tied on the highest score.');
    const reference = firebaseFirestoreApi.doc(firebaseFirestoreApi.collection(firestore, 'users', user.uid, 'games'));
    const batch = firebaseFirestoreApi.writeBatch(firestore);
    const { scores, ...summary } = game;
    batch.set(reference, {
      ...summary, ownerUid: user.uid, turns: scores.map((score) => score.turns),
      winnerIndex: winner.winnerIndex, tied: winner.tied,
      winnerName: winner.tied ? 'Tie' : game.playerNames[winner.winnerIndex],
      winnerPlayerId: winner.tied ? null : game.playerIds[winner.winnerIndex],
      createdAt: firebaseFirestoreApi.serverTimestamp(), completedAt: firebaseFirestoreApi.serverTimestamp(),
    });
    scores.forEach((score, index) => batch.set(firebaseFirestoreApi.doc(reference, 'scores', String(index)), {
      score, index, total: game.totals[index], createdAt: firebaseFirestoreApi.serverTimestamp(),
    }));
    await batch.commit();
    this.saved('dominion');
    return reference.id;
  }

  /** Every game without its score sheets. */
  async summaries(): Promise<GameSummary[]> {
    return (await this.gameDocuments()).map((game) => this.summary(game));
  }

  /**
   * Every game with only the scores that ratings compare, so `scores` can be partial or missing.
   * Use `game()` for a full score sheet.
   */
  async gamesForRatings(): Promise<SavedGame[]> {
    const user = this.auth.user();
    if (!user) return [];
    return this.cached(user.uid, 'ratings', async () => Promise.all((await this.gameDocuments()).map(async (game) => {
      const { id, data } = game;
      if ('forfeited' in data) return this.summary(game) as SavedGame;
      const scores = storedTieBreaks(data) ?? (this.needsScoreDocuments(data)
        ? await Promise.all((data['playerNames'] as string[]).map(async (_, index) => {
          const score = await firebaseFirestoreApi.getDoc(firebaseFirestoreApi.doc(
            firestore, 'users', user.uid, 'games', id, 'scores', String(index)));
          if (!score.exists()) throw new Error('A saved score sheet is missing.');
          return score.data()['score'];
        })) : null);
      return {
        ...this.summary(game),
        ...(data['gameSlug'] === 'sea-salt-paper'
          ? { roundScores: fromStoredSeaSaltRounds(data['roundScores'] as StoredSeaSaltRound[]) } : {}),
        ...(isRoundSheetSlug(data['gameSlug'])
          ? { roundScores: fromStoredRounds(data as StoredRounds, data['playerNames'].length) } : {}),
        ...(scores ? { scores } : {}),
      } as SavedGame;
    })));
  }

  /** Concordia and Dominion never compare scores, and Castle Combo only does for equal totals. */
  private needsScoreDocuments(data: Record<string, unknown>): boolean {
    if (data['gameSlug'] === 'castle-combo') {
      const totals = data['totals'] as number[];
      return !('scores' in data) && new Set(totals).size < totals.length;
    }
    return data['gameSlug'] === 'castles-of-burgundy' || isScoreSheetSlug(data['gameSlug'] as string);
  }

  /** Reads the whole history once, then only what was saved since. */
  private async gameDocuments(): Promise<StoredGame[]> {
    const user = this.auth.user();
    if (!user) return [];
    return this.cached(user.uid, 'games', async () => {
      const known = gameStore.read(user.uid);
      const newest = known?.games[0];
      if (known && newest) {
        // Includes the newest known game: if it is missing, games were removed and everything is read again.
        const { games, offline } = await this.query(user.uid,
          firebaseFirestoreApi.where('completedAt', '>=', newest.data['completedAt']),
          firebaseFirestoreApi.orderBy('completedAt', 'desc'));
        if (offline) return known.games;
        if (games.some(({ id }) => id === newest.id)) {
          const ids = new Set(games.map(({ id }) => id));
          const merged = [...games, ...known.games.filter(({ id }) => !ids.has(id))];
          if (games.length > 1) this.store(user.uid, known.readAt, merged);
          return merged;
        }
      }
      const { games, offline } = await this.query(user.uid, firebaseFirestoreApi.orderBy('completedAt', 'desc'));
      if (!offline) this.store(user.uid, Date.now(), games);
      return games;
    });
  }

  private store(uid: string, readAt: number, games: StoredGame[]): void {
    // Someone may have signed out while the games were loading.
    if (this.auth.user()?.uid === uid) gameStore.write(uid, readAt, games);
  }

  private async query(uid: string, ...constraints: QueryConstraint[]): Promise<{ games: StoredGame[]; offline: boolean }> {
    const result = await firebaseFirestoreApi.getDocs(firebaseFirestoreApi.query(
      firebaseFirestoreApi.collection(firestore, 'users', uid, 'games'), ...constraints,
    ));
    // Without a connection the SDK answers with an empty list instead of failing. Never keep that.
    const offline = result.metadata?.fromCache === true;
    if (offline) this.forget();
    return { games: result.docs.map((snapshot) => ({ id: snapshot.id, data: snapshot.data() })), offline };
  }

  private summary({ id, data }: StoredGame): GameSummary {
    return {
      ...data,
      id,
      completedAt: (data['completedAt'] as Timestamp).toDate(),
      createdAt: (data['createdAt'] as Timestamp).toDate(),
    } as GameSummary;
  }

  /** Loads the latest games without their score sheets, which are stored separately. */
  async recentGames(count: number): Promise<GameSummary[]> {
    const user = this.auth.user();
    if (!user) return [];
    if (gameStore.read(user.uid)) return (await this.summaries()).slice(0, count);
    return this.cached(user.uid, `recent/${count}`, async () => (await this.query(user.uid,
      firebaseFirestoreApi.orderBy('completedAt', 'desc'), firebaseFirestoreApi.limit(count),
    )).games.map((game) => this.summary(game)));
  }

  async game(gameId: string): Promise<SavedGame> {
    const user = this.auth.user();
    if (!user) throw new Error('Sign in before loading a game.');
    return this.cached(user.uid, `game/${gameId}`, () => this.loadGame(user, gameId));
  }

  private async loadGame(user: { uid: string }, gameId: string): Promise<SavedGame> {
    const reference = firebaseFirestoreApi.doc(firestore, 'users', user.uid, 'games', gameId);
    const snapshot = await firebaseFirestoreApi.getDoc(reference);
    if (!snapshot.exists()) throw new Error('Game not found.');
    const data = snapshot.data();
    if ('forfeited' in data) return this.summary({ id: snapshot.id, data }) as SavedGame;
    const gameSlug = data['gameSlug'];
    const scoreDocuments = gameSlug === 'concordia' || gameSlug === 'castles-of-burgundy' || gameSlug === 'dominion'
      || isScoreSheetSlug(gameSlug)
      || (gameSlug === 'castle-combo' && !('scores' in data));
    const scoreData = scoreDocuments
      ? await Promise.all((data['playerNames'] as string[]).map(async (_, index) => {
        const score = await firebaseFirestoreApi.getDoc(firebaseFirestoreApi.doc(reference, 'scores', String(index)));
        if (!score.exists()) throw new Error('A saved score is missing.');
        return score.data();
      })) : null;
    let rounds: LostCitiesRound[] | undefined;
    if (gameSlug === 'lost-cities' && data['hasDetails'] === true) {
      const details = await Promise.all(Array.from({ length: 6 }, async (_, index) => {
        const detail = await firebaseFirestoreApi.getDoc(firebaseFirestoreApi.doc(reference, 'details', String(index)));
        if (!detail.exists()) throw new Error('A saved score sheet is missing.');
        return detail.data()['expeditions'] as LostCitiesRound['player1'];
      }));
      rounds = [0, 1, 2].map((index) => ({ player1: details[index * 2], player2: details[index * 2 + 1] }));
      const roundScores = data['roundScores'] as SavedLostCitiesGame['roundScores'];
      const expeditions = expeditionsForCount(data['expeditionCount'] as LostCitiesExpeditionCount);
      if (rounds.some((round, index) => (['player1', 'player2'] as const).some((player) =>
        expeditions.reduce((sum, expedition) => sum + scoreExpedition(round[player][expedition.id]), 0)
          !== roundScores[index][player]))) {
        throw new Error('Saved score sheet does not match the recorded scores.');
      }
    }
    const calculatedScores = gameSlug === 'concordia' && data['hasInputs'] === true
      ? await Promise.all((data['playerNames'] as string[]).map(async (_, index) => {
        const detail = await firebaseFirestoreApi.getDoc(firebaseFirestoreApi.doc(reference, 'inputs', String(index)));
        if (!detail.exists()) throw new Error('A saved score sheet is missing.');
        return detail.data()['input'] as ConcordiaPlayerScore;
      })) : undefined;
    if (this.auth.user()?.uid !== user.uid) throw new Error('Your account changed. Reload this page.');
    return {
      ...data,
      ...(gameSlug === 'sea-salt-paper'
        ? { roundScores: fromStoredSeaSaltRounds(data['roundScores'] as StoredSeaSaltRound[]) } : {}),
      ...(isRoundSheetSlug(gameSlug) ? { roundScores: fromStoredRounds(data as StoredRounds, data['playerNames'].length) } : {}),
      ...(scoreData ? { scores: scoreData.map((score) => score['score']) } : {}),
      ...(rounds ? { rounds } : {}),
      ...(calculatedScores ? { calculatedScores } : {}),
      id: snapshot.id,
      completedAt: (data['completedAt'] as Timestamp).toDate(),
      createdAt: (data['createdAt'] as Timestamp).toDate(),
    } as SavedGame;
  }

  async leaderboard(gameSlug: GameSlug): Promise<LeaderboardEntry[]> {
    const user = this.auth.user();
    if (!user) throw new Error('Sign in before loading a leaderboard.');
    const games = gameStore.read(user.uid)
      ? (await this.gameDocuments()).filter(({ data }) => data['gameSlug'] === gameSlug)
      : await this.cached(user.uid, `leaderboard/${gameSlug}`, async () =>
        (await this.query(user.uid, firebaseFirestoreApi.where('gameSlug', '==', gameSlug))).games);

    return games.flatMap(({ id, data }) => {
      const names: unknown = data['playerNames'];
      const totals: unknown = data['totals'];
      const completedAt: unknown = data['completedAt'];
      if (!Array.isArray(names) || !names.every((name): name is string => typeof name === 'string')
          || !(completedAt instanceof Timestamp)) {
        throw new Error('Invalid saved game for leaderboard.');
      }
      const seats = 'forfeited' in data ? finalScoreSeats(data as SavedForfeitedGame) : names.map((_, index) => index);
      const scores: unknown[] = gameSlug === 'lost-cities' && !('forfeited' in data)
        ? totals !== null && typeof totals === 'object' && !Array.isArray(totals)
          ? [Reflect.get(totals, 'player1'), Reflect.get(totals, 'player2')] : []
        : Array.isArray(totals) ? totals : [];
      if (scores.length !== names.length || scores.length === 0
          || !seats.map((seat) => scores[seat]).every((score) => typeof score === 'number' && Number.isFinite(score))) {
        throw new Error('Invalid saved game scores for leaderboard.');
      }
      return seats.map((playerIndex) => ({
        gameId: id,
        playerIndex,
        playerName: names[playerIndex],
        score: scores[playerIndex] as number,
        completedAt: completedAt.toDate(),
      }));
    }).sort((a, b) => (isRoundSheetSlug(gameSlug) && ROUND_SHEETS[gameSlug].lowestWins ? a.score - b.score : b.score - a.score) || b.completedAt.getTime() - a.completedAt.getTime());
  }
}
