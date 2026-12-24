import { Injectable, inject } from '@angular/core';
import {
  Timestamp,
} from 'firebase/firestore';

import { AuthService } from '../auth/auth.service';
import { AnalyticsService } from '../analytics/analytics.service';
import { firebaseFirestoreApi, firestore } from '../firebase/firebase';
import { GameSummary } from './game-outcome';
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
export type SavedGame = SavedLostCitiesGame | SavedSeaSaltPaperGame | SavedCastleComboGame | SavedConcordiaGame | SavedBurgundyGame | SavedDominionGame | SavedScoreSheetGame | SavedRoundSheetGame;
export type GameSlug = SavedGame['gameSlug'];
export interface LeaderboardEntry {
  gameId: string;
  playerIndex: number;
  playerName: string;
  score: number;
  completedAt: Date;
}

@Injectable({ providedIn: 'root' })
export class GameRecordsService {
  private readonly auth = inject(AuthService);
  private readonly analytics = inject(AnalyticsService);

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
    this.analytics.saved(game.gameSlug);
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
    this.analytics.saved(game.gameSlug);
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
    this.analytics.saved('lost-cities');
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
    this.analytics.saved('sea-salt-paper');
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
    this.analytics.saved('castle-combo');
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
    this.analytics.saved('concordia');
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
    this.analytics.saved('dominion');
    return reference.id;
  }

  async history(): Promise<SavedGame[]> {
    const user = this.auth.user();
    if (!user) return [];

    const result = await firebaseFirestoreApi.getDocs(firebaseFirestoreApi.query(
      firebaseFirestoreApi.collection(firestore, 'users', user.uid, 'games'),
      firebaseFirestoreApi.orderBy('completedAt', 'desc'),
    ));

    return Promise.all(result.docs
      .map(async (snapshot) => {
        const data = snapshot.data();
        const roundScores = data['roundScores'] as StoredSeaSaltRound[];
        const usesScoreDocuments = data['gameSlug'] === 'concordia' || data['gameSlug'] === 'castles-of-burgundy' || data['gameSlug'] === 'dominion'
          || isScoreSheetSlug(data['gameSlug'])
          || (data['gameSlug'] === 'castle-combo' && !('scores' in data));
        const playerScores = usesScoreDocuments
          ? await Promise.all((data['playerNames'] as string[]).map(async (_, index) => {
            const score = await firebaseFirestoreApi.getDoc(firebaseFirestoreApi.doc(snapshot.ref, 'scores', String(index)));
            if (!score.exists()) {
              const label = data['gameSlug'] === 'dominion' ? 'Dominion' : data['gameSlug'] === 'concordia' ? 'Concordia'
                : data['gameSlug'] === 'castles-of-burgundy' ? 'Castles of Burgundy'
                  : isScoreSheetSlug(data['gameSlug']) ? SCORE_SHEETS[data['gameSlug']].name : 'Castle Combo';
              throw new Error(`A ${label} score is missing.`);
            }

            return score.data()['score'];
          }))
          : null;
        return {
          ...data,
          ...(data['gameSlug'] === 'sea-salt-paper'
            ? { roundScores: fromStoredSeaSaltRounds(roundScores) }
            : {}),
          ...(isRoundSheetSlug(data['gameSlug'])
            ? { roundScores: fromStoredRounds(data as StoredRounds, data['playerNames'].length) } : {}),
          ...(playerScores ? { scores: playerScores } : {}),
          id: snapshot.id,
          completedAt: (data['completedAt'] as Timestamp).toDate(),
          createdAt: (data['createdAt'] as Timestamp).toDate(),
        } as SavedGame;
      }));
  }

  /** Loads the latest games without their score sheets, which history() reads one by one. */
  async recentGames(count: number): Promise<GameSummary[]> {
    const user = this.auth.user();
    if (!user) return [];
    const result = await firebaseFirestoreApi.getDocs(firebaseFirestoreApi.query(
      firebaseFirestoreApi.collection(firestore, 'users', user.uid, 'games'),
      firebaseFirestoreApi.orderBy('completedAt', 'desc'),
      firebaseFirestoreApi.limit(count),
    ));
    return result.docs.map((snapshot) => {
      const data = snapshot.data();
      return {
        ...data,
        id: snapshot.id,
        completedAt: (data['completedAt'] as Timestamp).toDate(),
        createdAt: (data['createdAt'] as Timestamp).toDate(),
      } as GameSummary;
    });
  }

  async game(gameId: string): Promise<SavedGame> {
    const user = this.auth.user();
    if (!user) throw new Error('Sign in before loading a game.');
    const reference = firebaseFirestoreApi.doc(firestore, 'users', user.uid, 'games', gameId);
    const snapshot = await firebaseFirestoreApi.getDoc(reference);
    if (!snapshot.exists()) throw new Error('Game not found.');
    const data = snapshot.data();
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
    const result = await firebaseFirestoreApi.getDocs(firebaseFirestoreApi.query(
      firebaseFirestoreApi.collection(firestore, 'users', user.uid, 'games'),
      firebaseFirestoreApi.where('gameSlug', '==', gameSlug),
    ));

    return result.docs.flatMap((snapshot) => {
      const data = snapshot.data();
      const names: unknown = data['playerNames'];
      const totals: unknown = data['totals'];
      const completedAt: unknown = data['completedAt'];
      if (!Array.isArray(names) || !names.every((name): name is string => typeof name === 'string')
          || !(completedAt instanceof Timestamp)) {
        throw new Error('Invalid saved game for leaderboard.');
      }
      const scores: unknown[] = gameSlug === 'lost-cities'
        ? totals !== null && typeof totals === 'object' && !Array.isArray(totals)
          ? [Reflect.get(totals, 'player1'), Reflect.get(totals, 'player2')] : []
        : Array.isArray(totals) ? totals : [];
      if (scores.length !== names.length || scores.length === 0
          || !scores.every((score): score is number => typeof score === 'number' && Number.isFinite(score))) {
        throw new Error('Invalid saved game scores for leaderboard.');
      }
      return names.map((playerName, playerIndex) => ({
        gameId: snapshot.id,
        playerIndex,
        playerName,
        score: scores[playerIndex],
        completedAt: completedAt.toDate(),
      }));
    }).sort((a, b) => (isRoundSheetSlug(gameSlug) && ROUND_SHEETS[gameSlug].lowestWins ? a.score - b.score : b.score - a.score) || b.completedAt.getTime() - a.completedAt.getTime());
  }
}
