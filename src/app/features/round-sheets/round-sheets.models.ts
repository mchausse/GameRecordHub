export type RoundSheetSlug = 'skyjo' | 'scattergories' | 'flip-7';

export interface RoundSheetDefinition {
  minPlayers: number;
  maxPlayers: number;
  minScore: number;
  maxScore: number;
  startingRounds: number;
  /** The lowest total wins, and the player who ends a round needs its lowest score. */
  lowestWins: boolean;
  /** The game only ends when a player has this many points. */
  target: number;
  /** Players tied for first place keep playing until one of them leads. */
  playOffTies?: boolean;
  rulesUrl: string;
  note: string;
}

export const MAX_ROUNDS = 20;

export const ROUND_SHEETS: Record<RoundSheetSlug, RoundSheetDefinition> = {
  skyjo: {
    // 12 cards from the deck: 5 × −2 and 7 × −1 at best, 10 × 12 and 2 × 11 at worst.
    minPlayers: 2, maxPlayers: 8, minScore: -17, maxScore: 142, startingRounds: 1, lowestWins: true, target: 100,
    rulesUrl: 'https://officialgamerules.org/game-rules/skyjo/',
    note: 'Enter the points on the cards; penalties are added for you. A player who ends the round without the only lowest score doubles their points, if positive. The game ends when a player reaches 100 points, and the lowest total wins.',
  },
  scattergories: {
    minPlayers: 2, maxPlayers: 6, minScore: 0, maxScore: 99, startingRounds: 3, lowestWins: false, target: 1,
    rulesUrl: 'https://www.geekyhobbies.com/scattergories-rules/',
    note: 'Score 1 point for each accepted answer nobody else wrote. Add your bonus points if you play with them. The highest total wins; add a round to break a tie.',
  },
  'flip-7': {
    // Seven cards from 6 to 12 doubled, every bonus card and the Flip 7 bonus: 63 × 2 + 30 + 15.
    minPlayers: 3, maxPlayers: 8, minScore: 0, maxScore: 171, startingRounds: 1, lowestWins: false, target: 200, playOffTies: true,
    rulesUrl: 'https://theop.games/pages/flip-7-faqs',
    note: 'Enter each player’s points for the round, or 0 after a bust. Double the number cards for ×2 first, then add the bonus cards and 15 points for a Flip 7. The highest total wins once a player reaches 200 points; play more rounds to break a tie.',
  },
};

export interface SheetRound {
  /** The points on each player's cards or list, before any penalty. */
  scores: number[];
  /** The player who ended a Skyjo round. */
  ender: number | null;
}

export interface SavedRoundSheetGame {
  id: string;
  ownerUid: string;
  gameSlug: RoundSheetSlug;
  playerNames: string[];
  playerIds: Array<string | null>;
  roundScores: SheetRound[];
  totals: number[];
  winnerIndex: number | null;
  winnerName: string;
  winnerPlayerId: string | null;
  completedAt: Date;
  createdAt: Date;
}

/** Firestore has no nested lists, and its rules no loops, so rounds are saved as one flat list. */
export interface StoredRounds {
  roundScores: number[];
  roundEnders: number[];
}

export function toStoredRounds(rounds: SheetRound[]): StoredRounds {
  return {
    roundScores: rounds.flatMap(({ scores }) => scores),
    roundEnders: rounds.flatMap(({ ender }) => ender === null ? [] : [ender]),
  };
}

export function fromStoredRounds({ roundScores, roundEnders }: StoredRounds, count: number): SheetRound[] {
  return Array.from({ length: roundScores.length / count }, (_, round) => ({
    scores: roundScores.slice(round * count, (round + 1) * count), ender: roundEnders[round] ?? null,
  }));
}

export function isRoundSheetSlug(slug: string): slug is RoundSheetSlug {
  return Object.hasOwn(ROUND_SHEETS, slug);
}

/** The points a round adds to a player's total. */
export function roundPoints(slug: RoundSheetSlug, round: SheetRound, player: number): number {
  const score = round.scores[player];
  const doubled = ROUND_SHEETS[slug].lowestWins && round.ender === player && score > 0
    && round.scores.some((other, index) => index !== player && other <= score);
  return doubled ? score * 2 : score;
}

export function roundTotals(slug: RoundSheetSlug, rounds: SheetRound[]): number[] {
  return rounds[0].scores.map((_, player) => rounds.reduce((sum, round) => sum + roundPoints(slug, round, player), 0));
}

export function roundSheetWinner(slug: RoundSheetSlug, totals: number[]): number | null {
  const best = ROUND_SHEETS[slug].lowestWins ? Math.min(...totals) : Math.max(...totals);
  return totals.filter((total) => total === best).length === 1 ? totals.indexOf(best) : null;
}

export function validRounds(slug: RoundSheetSlug, rounds: SheetRound[], count: number): boolean {
  const { minScore, maxScore, lowestWins } = ROUND_SHEETS[slug];
  return rounds.length >= 1 && rounds.length <= MAX_ROUNDS && rounds.every(({ scores, ender }) => scores.length === count
    && scores.every((score) => Number.isInteger(score) && score >= minScore && score <= maxScore)
    && (lowestWins ? ender !== null && Number.isInteger(ender) && ender >= 0 && ender < count : ender === null));
}

export function isRoundSheetComplete(slug: RoundSheetSlug, totals: number[]): boolean {
  const { target, playOffTies } = ROUND_SHEETS[slug];
  return totals.some((total) => total >= target) && (!playOffTies || roundSheetWinner(slug, totals) !== null);
}
