import { Injectable, inject } from '@angular/core';
import { Timestamp } from 'firebase/firestore';

import { AuthService } from '../auth/auth.service';
import { firebaseFirestoreApi, firestore } from '../firebase/firebase';
import { NewSavedPlayer, SavedPlayer } from './player.models';

/** Players added on another device show up after this, or after reloading the page. */
const CACHE_TIME = 300_000;

@Injectable({ providedIn: 'root' })
export class PlayersService {
  private readonly auth = inject(AuthService);
  private cache: { uid: string; at: number; players: Promise<SavedPlayer[]> } | null = null;

  /** Kept for a few minutes: every score sheet and the home page ask for this list. */
  async list(): Promise<SavedPlayer[]> {
    const user = this.auth.user();
    if (!user) throw new Error('Sign in to manage players.');
    if (this.cache?.uid !== user.uid || Date.now() - this.cache.at >= CACHE_TIME) {
      const cache = { uid: user.uid, at: Date.now(), players: this.load(user) };
      this.cache = cache;
      cache.players.catch(() => { if (this.cache === cache) this.cache = null; });
    }
    return [...await this.cache.players];
  }

  /** Applies our own change to the kept list, so it is not read again. */
  private change(uid: string, update: (players: SavedPlayer[]) => SavedPlayer[]): void {
    if (this.cache?.uid !== uid) return;
    const cache = this.cache;
    cache.players = cache.players.then((players) => update(players).sort((a, b) => a.name < b.name ? -1 : Number(a.name > b.name)));
    cache.players.catch(() => { if (this.cache === cache) this.cache = null; });
  }

  private async load(user: { uid: string }): Promise<SavedPlayer[]> {

    const snapshot = await firebaseFirestoreApi.getDocs(
      firebaseFirestoreApi.query(
        firebaseFirestoreApi.collection(firestore, 'users', user.uid, 'players'),
        firebaseFirestoreApi.orderBy('name', 'asc'),
      ),
    );

    // Without a connection the SDK answers with an empty list instead of failing. Never keep that.
    if (snapshot.metadata?.fromCache) this.cache = null;
    return snapshot.docs.map((document) => {
      const data = document.data();
      return {
        id: document.id,
        ownerUid: data['ownerUid'] as string,
        name: data['name'] as string,
        createdAt: (data['createdAt'] as Timestamp).toDate(),
        updatedAt: (data['updatedAt'] as Timestamp).toDate(),
      };
    });
  }

  async create(player: NewSavedPlayer): Promise<SavedPlayer> {
    const user = this.auth.user();
    if (!user) throw new Error('Sign in to manage players.');
    const name = this.validName(player.name);
    const reference = await firebaseFirestoreApi.addDoc(
      firebaseFirestoreApi.collection(firestore, 'users', user.uid, 'players'),
      {
        ownerUid: user.uid,
        name,
        createdAt: firebaseFirestoreApi.serverTimestamp(),
        updatedAt: firebaseFirestoreApi.serverTimestamp(),
      },
    );
    const now = new Date();
    const created = { id: reference.id, ownerUid: user.uid, name, createdAt: now, updatedAt: now };
    this.change(user.uid, (players) => [...players.filter(({ id }) => id !== created.id), created]);
    return created;
  }

  async rename(playerId: string, name: string): Promise<void> {
    const user = this.auth.user();
    if (!user) throw new Error('Sign in to manage players.');
    const valid = this.validName(name);
    await firebaseFirestoreApi.updateDoc(
      firebaseFirestoreApi.doc(firestore, 'users', user.uid, 'players', playerId),
      {
        name: valid,
        updatedAt: firebaseFirestoreApi.serverTimestamp(),
      },
    );
    this.change(user.uid, (players) => players.map((player) =>
      player.id === playerId ? { ...player, name: valid, updatedAt: new Date() } : player));
  }

  private validName(name: string): string {
    const trimmed = name.trim();
    if (!trimmed) throw new Error('Enter a player name.');
    if (trimmed.length > 50) throw new Error('Player names must be 50 characters or fewer.');
    return trimmed;
  }
}
