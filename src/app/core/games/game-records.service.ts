import { Injectable, inject } from '@angular/core';
import {
  Timestamp,
} from 'firebase/firestore';

import { AuthService } from '../auth/auth.service';
import { AnalyticsService } from '../analytics/analytics.service';
import { firebaseFirestoreApi, firestore } from '../firebase/firebase';
import { LostCitiesExpeditionCount, SavedLostCitiesGame } from '../../features/lost-cities/lost-cities.models';
import { SavedSeaSaltPaperGame, StoredSeaSaltRound, determineWinnerIndex, fromStoredSeaSaltRounds, toStoredSeaSaltRounds } from '../../features/sea-salt-paper/sea-salt-paper.models';
import { SavedCastleComboGame, determineCastleComboWinner } from '../../features/castle-combo/castle-combo.models';
import { SavedConcordiaGame, determineConcordiaWinner } from '../../features/concordia/concordia.models';

export type NewLostCitiesGame = Omit<SavedLostCitiesGame, 'id' | 'completedAt' | 'createdAt' | 'winnerName' | 'winnerPlayerId' | 'ownerUid' | 'expeditionCount'> & {
  expeditionCount: LostCitiesExpeditionCount;
};
export type NewSeaSaltPaperGame = Omit<SavedSeaSaltPaperGame, 'id' | 'completedAt' | 'createdAt' | 'winnerName' | 'winnerPlayerId' | 'ownerUid'>;
export type NewCastleComboGame = Omit<SavedCastleComboGame, 'id' | 'completedAt' | 'createdAt' | 'winnerName' | 'winnerPlayerId' | 'ownerUid'>;
export type NewConcordiaGame = Omit<SavedConcordiaGame, 'id' | 'completedAt' | 'createdAt' | 'winnerName' | 'winnerPlayerId' | 'winnerIndex' | 'ownerUid'>;
export type SavedGame = SavedLostCitiesGame | SavedSeaSaltPaperGame | SavedCastleComboGame | SavedConcordiaGame;

@Injectable({ providedIn: 'root' })
export class GameRecordsService {
  private readonly auth = inject(AuthService);
  private readonly analytics = inject(AnalyticsService);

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
    const reference = await firebaseFirestoreApi.addDoc(
      firebaseFirestoreApi.collection(firestore, 'users', user.uid, 'games'), {
      ...game,
      playerIds,
      ownerUid: user.uid,
      winnerName,
      winnerPlayerId: winnerIndex === -1 ? null : playerIds[winnerIndex],
      createdAt: firebaseFirestoreApi.serverTimestamp(),
      completedAt: firebaseFirestoreApi.serverTimestamp(),
    });
    this.analytics.saved('lost-cities');
    return reference.id;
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
    const { scores, ...summary } = game;
    batch.set(reference, {
        ...summary,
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
    });
    await batch.commit();
    this.analytics.saved('concordia');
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
        const usesScoreDocuments = data['gameSlug'] === 'concordia'
          || (data['gameSlug'] === 'castle-combo' && !('scores' in data));
        const playerScores = usesScoreDocuments
          ? await Promise.all((data['playerNames'] as string[]).map(async (_, index) => {
            const score = await firebaseFirestoreApi.getDoc(firebaseFirestoreApi.doc(snapshot.ref, 'scores', String(index)));
            if (!score.exists()) throw new Error(`A ${data['gameSlug'] === 'concordia' ? 'Concordia' : 'Castle Combo'} score is missing.`);
            return score.data()['score'];
          }))
          : null;
        return {
          ...data,
          ...(data['gameSlug'] === 'sea-salt-paper'
            ? { roundScores: fromStoredSeaSaltRounds(roundScores) }
            : {}),
          ...(playerScores ? { scores: playerScores } : {}),
          id: snapshot.id,
          completedAt: (data['completedAt'] as Timestamp).toDate(),
          createdAt: (data['createdAt'] as Timestamp).toDate(),
        } as SavedGame;
      }));
  }

}
