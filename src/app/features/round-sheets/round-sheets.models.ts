export type RoundSheetSlug = 'skyjo' | 'scattergories' | 'flip-7' | 'skull-king' | 'wizard';

/** What a player bid and won in a round of a trick-taking game. */
export interface TrickEntry {
  bid: number;
  tricks: number;
  bonus: number;
}

export interface TrickRules {
  /** The number of rounds of a game with this many players. */
  rounds: (players: number) => number;
  /** The tricks played in a round, numbered from 1. */
  tricks: (round: number, players: number) => number;
  /** Some tricks can have no winner. */
  lostTricks?: boolean;
  /** The highest bonus of a round. A negative one always counts; the others need the right bid. */
  maxBonus: number;
  minBonus: number;
  points: (entry: TrickEntry, round: number) => number;
}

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
  /** Scores come from bids and tricks, over a set number of rounds. */
  bidding?: TrickRules;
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
  'skull-king': {
    minPlayers: 2, maxPlayers: 8, minScore: -120, maxScore: 500, startingRounds: 1, lowestWins: false, target: -Infinity,
    rulesUrl: 'https://rulespal.com/skull-king/rulebook',
    note: 'A right bid scores 20 points per trick, and a wrong one loses 10 points for each trick over or under. A bid of 0 wins or loses 10 points per card dealt. Enter bonus points for captured cards; they only count with the right bid. Enter a lost Rascal wager as a negative bonus. Tied players share the victory.',
    bidding: {
      rounds: () => 10, tricks: (round, players) => Math.min(round, players === 8 ? 8 : round), lostTricks: true, minBonus: -20, maxBonus: 300,
      points: ({ bid, tricks, bonus }, round) => {
        const right = bid === tricks;
        const base = bid === 0 ? (right ? 10 : -10) * round : right ? 20 * bid : -10 * Math.abs(bid - tricks);
        return base + (right || bonus < 0 ? bonus : 0);
      },
    },
  },
  wizard: {
    minPlayers: 3, maxPlayers: 6, minScore: -200, maxScore: 220, startingRounds: 1, lowestWins: false, target: -Infinity,
    rulesUrl: 'https://rulespal.com/wizard/rulebook',
    note: 'A right bid scores 20 points plus 10 per trick, and a wrong one loses 10 points for each trick over or under. The game has 20 rounds with 3 players, 15 with 4, 12 with 5 and 10 with 6. Tied players share the victory.',
    bidding: {
      rounds: (players) => 60 / players, tricks: (round) => round, minBonus: 0, maxBonus: 0,
      points: ({ bid, tricks }) => bid === tricks ? 20 + 10 * tricks : -10 * Math.abs(bid - tricks),
    },
  },
};

export interface SheetRound {
  /** The points on each player's cards or list, before any penalty. */
  scores: number[];
  /** The player who ended a Skyjo round. */
  ender: number | null;
  /** The bids and tricks the scores come from, in the games that have them. */
  entries?: TrickEntry[];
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
  roundBids?: number[];
  roundTricks?: number[];
  roundBonuses?: number[];
}

export function toStoredRounds(rounds: SheetRound[]): StoredRounds {
  return {
    roundScores: rounds.flatMap(({ scores }) => scores),
    roundEnders: rounds.flatMap(({ ender }) => ender === null ? [] : [ender]),
    ...(rounds.some(({ entries }) => entries) ? {
      roundBids: rounds.flatMap(({ entries = [] }) => entries.map(({ bid }) => bid)),
      roundTricks: rounds.flatMap(({ entries = [] }) => entries.map(({ tricks }) => tricks)),
      roundBonuses: rounds.flatMap(({ entries = [] }) => entries.map(({ bonus }) => bonus)),
    } : {}),
  };
}

export function fromStoredRounds({ roundScores, roundEnders, roundBids, roundTricks, roundBonuses }: StoredRounds, count: number): SheetRound[] {
  return Array.from({ length: roundScores.length / count }, (_, round) => ({
    scores: roundScores.slice(round * count, (round + 1) * count), ender: roundEnders[round] ?? null,
    ...(roundBids && roundTricks && roundBonuses ? {
      entries: Array.from({ length: count }, (__, player) => round * count + player)
        .map((index) => ({ bid: roundBids[index], tricks: roundTricks[index], bonus: roundBonuses[index] })),
    } : {}),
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

/** Works out the round of a trick-taking game, numbered from 1. */
export function trickRound({ points }: TrickRules, entries: TrickEntry[], round: number): SheetRound {
  return { scores: entries.map((entry) => points(entry, round)), ender: null, entries };
}

/** Whether these bids and tricks can happen in a round. */
export function validTricks({ tricks, lostTricks, minBonus, maxBonus }: TrickRules, entries: TrickEntry[], round: number): boolean {
  const cards = tricks(round, entries.length);
  const won = entries.reduce((sum, entry) => sum + entry.tricks, 0);
  return (lostTricks ? won <= cards : won === cards)
    && entries.every(({ bid, tricks: taken, bonus }) => [bid, taken, bonus].every(Number.isInteger)
      && bid >= 0 && bid <= cards && taken >= 0 && taken <= cards && bonus >= minBonus && bonus <= maxBonus && bonus % 10 === 0);
}

export function validRounds(slug: RoundSheetSlug, rounds: SheetRound[], count: number): boolean {
  const { minScore, maxScore, lowestWins, bidding } = ROUND_SHEETS[slug];
  return rounds.length >= 1 && rounds.length <= (bidding?.rounds(count) ?? MAX_ROUNDS) && rounds.every(({ scores, ender, entries }, index) => scores.length === count
    && (bidding ? entries?.length === count && validTricks(bidding, entries, index + 1)
      && trickRound(bidding, entries, index + 1).scores.every((score, player) => score === scores[player]) : !entries)
    && scores.every((score) => Number.isInteger(score) && score >= minScore && score <= maxScore)
    && (lowestWins ? ender !== null && Number.isInteger(ender) && ender >= 0 && ender < count : ender === null));
}

export function isRoundSheetComplete(slug: RoundSheetSlug, totals: number[], rounds: number): boolean {
  const { target, playOffTies, bidding } = ROUND_SHEETS[slug];
  if (bidding) return rounds === bidding.rounds(totals.length);
  return totals.some((total) => total >= target) && (!playOffTies || roundSheetWinner(slug, totals) !== null);
}
