import { Injectable, inject, signal } from '@angular/core';
import { collection, doc, getDoc, getDocs, getFirestore } from 'firebase/firestore/lite';

import { AuthService } from '../../core/auth/auth.service';
import { firebaseApp } from '../../core/firebase/firebase';
import { RequestGuard, answered } from '../../core/firebase/request-guard';
import { isRoundSheetSlug } from '../round-sheets/round-sheets.models';

type Data = Record<string, unknown>;

/**
 * Everything a game can store under itself. Add new subcollections here.
 * Firestore charges for a read even when it finds nothing, so only games that can have a part are asked for it.
 */
const GAME_PARTS: Record<string, (game: Data) => boolean> = {
  scores: ({ gameSlug, forfeited }) => !forfeited && gameSlug !== 'lost-cities' && gameSlug !== 'sea-salt-paper' && !isRoundSheetSlug(gameSlug as string),
  details: (game) => game['hasDetails'] === true,
  inputs: (game) => !game['forfeited'] && game['gameSlug'] === 'concordia',
};
/** The security rules allow no other draft. */
const DRAFT = 'castles-of-burgundy';
const GAMES_AT_ONCE = 8;

/**
 * The Lite SDK sends one plain request per read and reports every failure. The full SDK retries
 * forever when the database quota is used up, so an export would never end.
 */
export const exportApi = { collection, doc, getDoc, getDocs, getFirestore, timeout: 30_000 };

export const EXPORT_LIMIT = 'You can prepare your data 3 times per hour. Please try again later.';
/** An export reads every score sheet, so it is by far the most expensive button. */
const exportGuard = new RequestGuard({
  window: 3_600_000, requests: 3, documents: 3, key: 'game-record-hub-exports', message: EXPORT_LIMIT,
});

/** Firestore dates become ISO text. Everything else is stored as plain data already. */
export function toPlain(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(toPlain);
  if (typeof value !== 'object' || value === null) return value;
  if ('toDate' in value && typeof value.toDate === 'function') return (value.toDate() as Date).toISOString();
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, toPlain(item)]));
}

/** Collects everything saved for the signed-in user, or fails: never a part of it. */
@Injectable({ providedIn: 'root' })
export class DataExportService {
  private readonly auth = inject(AuthService);
  private readonly _progress = signal<{ done: number; total: number } | null>(null);
  /** Games read so far. */
  readonly progress = this._progress.asReadonly();

  async export(): Promise<Data> {
    this._progress.set(null);
    const user = this.auth.user();
    if (!user) throw new Error('Sign in before exporting data.');
    exportGuard.start();
    const root = ['users', user.uid];
    const [profile, players, games, draft] = await Promise.all([
      this.document(root), this.collection([...root, 'players']), this.collection([...root, 'games']),
      this.document([...root, 'drafts', DRAFT]),
    ]);
    const detailed: Data[] = new Array(games.length);
    let next = 0;
    let done = 0;
    this._progress.set({ done, total: games.length });
    const readGames = async () => {
      while (next < games.length) {
        const index = next++;
        detailed[index] = await this.withParts(root, games[index]);
        this._progress.set({ done: ++done, total: games.length });
      }
    };
    await Promise.all(Array.from({ length: GAMES_AT_ONCE }, readGames));
    const unfinished = draft
      ? [{ id: DRAFT, ...draft, saved_players: await this.collection([...root, 'drafts', DRAFT, 'players']) }]
      : [];
    return {
      exportedAt: new Date().toISOString(),
      account: {
        userId: user.uid, email: user.email, name: user.displayName, photo: user.photoURL,
        createdAt: user.metadata.creationTime ?? null, lastSignInAt: user.metadata.lastSignInTime ?? null,
      },
      profile, players, games: detailed, unfinishedGames: unfinished,
    };
  }

  private async withParts(root: string[], game: Data): Promise<Data> {
    const names = Object.keys(GAME_PARTS).filter((part) => GAME_PARTS[part](game));
    const parts = await Promise.all(names.map(async (part) =>
      [`saved_${part}`, await this.collection([...root, 'games', game['id'] as string, part])] as const));
    return { ...game, ...Object.fromEntries(parts.filter(([, items]) => items.length)) };
  }

  private async document(path: string[]): Promise<Data | null> {
    const [first, ...rest] = path;
    const snapshot = await answered(
      exportApi.getDoc(exportApi.doc(exportApi.getFirestore(firebaseApp), first, ...rest)), exportApi.timeout);
    return snapshot.exists() ? toPlain(snapshot.data()) as Data : null;
  }

  private async collection(path: string[]): Promise<Data[]> {
    const [first, ...rest] = path;
    const { docs } = await answered(
      exportApi.getDocs(exportApi.collection(exportApi.getFirestore(firebaseApp), first, ...rest)), exportApi.timeout);
    return docs.map((item) => ({ id: item.id, ...toPlain(item.data()) as Data }));
  }
}

export const fileApi = {
  create: (content: string): string => URL.createObjectURL(new Blob([content], { type: 'application/json' })),
  release: (url: string): void => URL.revokeObjectURL(url),
  /** Browsers may ignore this long after the click that asked for it, so the page also shows a link. */
  save(url: string, name: string): void {
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
  },
};
