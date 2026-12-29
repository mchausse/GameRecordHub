import type { GameSlug } from './game-records.service';

/**
 * A game in which at least one player gave up. Its score sheets are often incomplete, so it keeps
 * the ranking and totals in one document instead of the entries behind them.
 */
export interface SavedForfeitedGame {
  id: string;
  ownerUid: string;
  gameSlug: GameSlug;
  playerNames: string[];
  playerIds: Array<string | null>;
  /** The seats of the players who gave up. */
  forfeited: number[];
  /** 1 for the winner. Tied players share a place, and everyone who gave up shares the last one. */
  places: number[];
  /** Null when a player's entries were not complete. */
  totals: Array<number | null>;
  winnerIndex: number | null;
  winnerName: string;
  winnerPlayerId: string | null;
  completedAt: Date;
  createdAt: Date;
}

export type NewForfeitedGame = Pick<SavedForfeitedGame, 'gameSlug' | 'playerNames' | 'playerIds' | 'forfeited' | 'places' | 'totals'>;

export function isForfeited<T extends object>(game: T): game is Extract<T, { forfeited: number[] }> {
  return 'forfeited' in game;
}

export function standingSeats(count: number, forfeited: readonly number[]): number[] {
  return Array.from({ length: count }, (_, seat) => seat).filter((seat) => !forfeited.includes(seat));
}

/** Ranks the players. `compare` is positive when the first of two players did better, and 0 when they are tied. */
export function forfeitPlaces(count: number, forfeited: readonly number[], compare: (a: number, b: number) => number): number[] {
  const standing = standingSeats(count, forfeited);
  return Array.from({ length: count }, (_, seat) => forfeited.includes(seat) ? standing.length + 1
    : 1 + standing.filter((other) => other !== seat && compare(other, seat) > 0).length);
}

/** The only player in first place, or null when it is shared. */
export function forfeitWinner(places: readonly number[]): number | null {
  const first = places.indexOf(1);
  return places.includes(1, first + 1) ? null : first;
}

/** Whose totals are final scores: nobody's when the game stopped because only one player was left. */
export function finalScoreSeats({ playerNames, forfeited }: Pick<SavedForfeitedGame, 'playerNames' | 'forfeited'>): number[] {
  const standing = standingSeats(playerNames.length, forfeited);
  return standing.length > 1 ? standing : [];
}
