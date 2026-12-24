import { Timestamp } from 'firebase/firestore';

export const GAME_STORE_KEY = 'game-record-hub-games';
/** Everything is read again after this, in case a game was removed outside the app. */
export const FULL_READ_INTERVAL = 7 * 86_400_000;
/** Change this when the stored shape changes, so older copies are ignored. */
const VERSION = 1;

/** A game's own document, without its score sheets. */
export interface StoredGame {
  id: string;
  data: Record<string, any>;
}

type Stored = { version: number; uid: string; readAt: number; games: Array<{ id: string; data: Record<string, unknown>; dates: Record<string, [number, number]> }> };

function parse(): Stored | null {
  try {
    const stored = JSON.parse(localStorage.getItem(GAME_STORE_KEY) ?? 'null') as Stored | null;
    return stored?.version === VERSION && Array.isArray(stored.games) ? stored : null;
  } catch {
    return null;
  }
}

/**
 * Saved games never change, so this browser keeps them and only asks the database for new ones.
 * Without it, every page load would pay again for the whole history.
 */
export const gameStore = {
  read(uid: string): { readAt: number; games: StoredGame[] } | null {
    const stored = parse();
    const age = Date.now() - (stored?.readAt ?? 0);
    if (!stored || stored.uid !== uid || age < 0 || age >= FULL_READ_INTERVAL) return null;
    try {
      return { readAt: stored.readAt, games: stored.games.map(({ id, data, dates }) => ({
        id, data: { ...data, ...Object.fromEntries(Object.entries(dates).map(([key, [seconds, nanoseconds]]) =>
          [key, new Timestamp(seconds, nanoseconds)])) },
      })) };
    } catch {
      return null;
    }
  },

  write(uid: string, readAt: number, games: StoredGame[]): void {
    const stored: Stored = { version: VERSION, uid, readAt, games: games.map(({ id, data }) => {
      const entries = Object.entries(data);
      return {
        id,
        data: Object.fromEntries(entries.filter(([, value]) => !(value instanceof Timestamp))),
        dates: Object.fromEntries(entries.filter(([, value]) => value instanceof Timestamp)
          .map(([key, value]) => [key, [value.seconds, value.nanoseconds] as [number, number]])),
      };
    }) };
    try {
      localStorage.setItem(GAME_STORE_KEY, JSON.stringify(stored));
    } catch {
      // Full or blocked storage only means the next visit reads everything again.
      this.keepOnly(null);
    }
  },

  /** Removes the games of anyone else, so signing out leaves nothing behind on a shared computer. */
  keepOnly(uid: string | null): void {
    try {
      if (uid === null || parse()?.uid !== uid) localStorage.removeItem(GAME_STORE_KEY);
    } catch {
      // Blocked storage never held anything.
    }
  },
};
