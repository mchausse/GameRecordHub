import type { GameSlug } from '../games/game-records.service';

export const UNFINISHED_KEY = 'game-record-hub-unfinished-games';
/** Change this when the stored shape changes, so older copies are ignored. */
const VERSION = 1;

export interface UnfinishedGame {
  id: string;
  /** Whose game it is, or null for one scored without signing in. */
  uid: string | null;
  slug: GameSlug;
  updatedAt: number;
  /** The names at the table, to recognize the game in a list. */
  players: string[];
  /** The fields of the score sheet, by name. */
  state: Record<string, unknown>;
}

/** Unfinished games in this browser. Every tab shares them, so read them again before each change. */
export const unfinishedStore = {
  /** Returns null when the browser blocks storage. */
  read(): UnfinishedGame[] | null {
    let text: string | null;
    try {
      text = localStorage.getItem(UNFINISHED_KEY);
    } catch {
      return null;
    }
    try {
      const stored = JSON.parse(text ?? 'null') as { version: number; games: UnfinishedGame[] } | null;
      return stored?.version === VERSION && Array.isArray(stored.games) ? stored.games : [];
    } catch (error) {
      console.error('Unable to read the unfinished games.', error);
      return [];
    }
  },

  /** Returns whether the browser kept them. */
  write(games: UnfinishedGame[]): boolean {
    try {
      if (games.length) localStorage.setItem(UNFINISHED_KEY, JSON.stringify({ version: VERSION, games }));
      else localStorage.removeItem(UNFINISHED_KEY);
      return true;
    } catch (error) {
      console.error('Unable to keep the unfinished games.', error);
      return false;
    }
  },

  /** Removes the games of a deleted account. */
  forget(uid: string): void {
    const games = this.read();
    if (games?.some((game) => game.uid === uid)) this.write(games.filter((game) => game.uid !== uid));
  },
};
