import { Injectable, inject } from '@angular/core';

import { AnalyticsService } from '../../core/analytics/analytics.service';
import { AuthService } from '../../core/auth/auth.service';
import { GameRecordsService } from '../../core/games/game-records.service';
import { firebaseFirestoreApi, firestore } from '../../core/firebase/firebase';
import {
  BurgundyDraft, BurgundyPlayer, burgundyResults, determineBurgundyWinner,
} from './castles-of-burgundy.models';

@Injectable({ providedIn: 'root' })
export class CastlesOfBurgundyService {
  private readonly auth = inject(AuthService);
  private readonly analytics = inject(AnalyticsService);
  private readonly records = inject(GameRecordsService);

  async loadDraft(): Promise<BurgundyDraft | null> {
    const uid = this.requireUser();
    const snapshot = await firebaseFirestoreApi.getDoc(this.draftRef(uid));
    if (!snapshot.exists()) return null;
    const data = snapshot.data();
    const revision = data['revision'] as number;
    const count = data['playerCount'] as number;
    const players = await Promise.all(Array.from({ length: count }, async (_, index) => {
      const score = await firebaseFirestoreApi.getDoc(firebaseFirestoreApi.doc(snapshot.ref, 'players', String(index)));
      if (!score.exists() || score.data()['revision'] !== revision) {
        throw new Error('This game was changed on another device. Reload before saving.');
      }
      return score.data()['player'] as BurgundyPlayer;
    }));
    return { players, revision };
  }

  async saveDraft(players: BurgundyPlayer[], expectedRevision: number | null): Promise<number> {
    const uid = this.requireUser();
    const reference = this.draftRef(uid);
    return firebaseFirestoreApi.runTransaction(firestore, async (transaction) => {
      const current = await transaction.get(reference);
      this.assertRevision(current.exists() ? current.data()['revision'] : null, expectedRevision);
      const revision = (expectedRevision ?? 0) + 1;
      transaction.set(reference, {
        ownerUid: uid, playerCount: players.length, playerIds: players.map((player) => player.playerId), revision,
        createdAt: current.exists() ? current.data()['createdAt'] : firebaseFirestoreApi.serverTimestamp(),
        updatedAt: firebaseFirestoreApi.serverTimestamp(),
      });
      players.forEach((player, index) => {
        transaction.set(firebaseFirestoreApi.doc(reference, 'players', String(index)), { player, revision });
      });
      for (let index = players.length; index < (current.exists() ? current.data()['playerCount'] : 0); index++) {
        transaction.delete(firebaseFirestoreApi.doc(reference, 'players', String(index)));
      }
      return revision;
    });
  }

  /** Without a revision, the game was never in the account, so an unfinished game there is another one and stays. */
  async complete(players: BurgundyPlayer[], expectedRevision: number | null): Promise<string> {
    const uid = this.requireUser();
    const results = burgundyResults(players);
    const winnerIndex = determineBurgundyWinner(results);
    const reference = firebaseFirestoreApi.doc(firebaseFirestoreApi.collection(firestore, 'users', uid, 'games'));
    const draft = this.draftRef(uid);
    await firebaseFirestoreApi.runTransaction(firestore, async (transaction) => {
      const current = expectedRevision === null ? null : await transaction.get(draft);
      if (current) this.assertRevision(current.exists() ? current.data()['revision'] : null, expectedRevision);
      transaction.set(reference, {
        ownerUid: uid, gameSlug: 'castles-of-burgundy',
        playerNames: players.map((player) => player.name),
        playerIds: players.map((player) => player.playerId),
        totals: results.map((result) => result.total),
        emptySpaces: results.map((result) => result.emptySpaces),
        finalTurnOrders: results.map((result) => result.finalTurnOrder),
        winnerIndex, winnerName: players[winnerIndex].name, winnerPlayerId: players[winnerIndex].playerId,
        createdAt: firebaseFirestoreApi.serverTimestamp(), completedAt: firebaseFirestoreApi.serverTimestamp(),
      });
      players.forEach((score, index) => {
        transaction.set(firebaseFirestoreApi.doc(reference, 'scores', String(index)), {
          score, index, total: results[index].total, createdAt: firebaseFirestoreApi.serverTimestamp(),
        });
      });
      if (current?.exists()) {
        transaction.delete(draft);
        for (let index = 0; index < current.data()['playerCount']; index++) {
          transaction.delete(firebaseFirestoreApi.doc(draft, 'players', String(index)));
        }
      }
    });
    this.records.forget();
    this.analytics.saved('castles-of-burgundy');
    return reference.id;
  }

  async discardDraft(expectedRevision: number): Promise<void> {
    const uid = this.requireUser();
    const reference = this.draftRef(uid);
    await firebaseFirestoreApi.runTransaction(firestore, async (transaction) => {
      const current = await transaction.get(reference);
      this.assertRevision(current.exists() ? current.data()['revision'] : null, expectedRevision);
      transaction.delete(reference);
      if (current.exists()) {
        for (let index = 0; index < current.data()['playerCount']; index++) {
          transaction.delete(firebaseFirestoreApi.doc(reference, 'players', String(index)));
        }
      }
    });
  }

  private requireUser(): string {
    const uid = this.auth.user()?.uid;
    if (!uid) throw new Error('Sign in before saving a game.');
    return uid;
  }

  private draftRef(uid: string) {
    return firebaseFirestoreApi.doc(firestore, 'users', uid, 'drafts', 'castles-of-burgundy');
  }

  private assertRevision(actual: unknown, expected: number | null): void {
    if (actual !== expected) {
      throw new Error('This game was changed on another device. Reload before saving.');
    }
  }
}
