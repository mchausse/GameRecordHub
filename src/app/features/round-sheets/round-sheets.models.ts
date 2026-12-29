import { BELOTE, DealRules, TAROT } from './deals';

export type RoundSheetSlug = 'skyjo' | 'scattergories' | 'flip-7' | 'skull-king' | 'wizard'
  | '6-nimmt' | 'hearts' | 'uno' | 'rummikub' | 'qwirkle' | 'phase-10' | 'tarot' | 'belote';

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
  lowestWins: boolean;
  /** The player who ends a round doubles their points unless they have its only lowest score. */
  ender?: boolean;
  /** Rounds a game can have, when it is not MAX_ROUNDS. */
  maxRounds?: number;
  /** What a round is worth to each player, when it depends on everyone's entries. */
  points?: (scores: readonly number[]) => number[];
  /** What the entries of a round always add up to. */
  roundSum?: number;
  /** One player ends each round with fewer points left than everyone else. */
  soleLowest?: boolean;
  /** Players also complete phases. The first to complete them all wins, and points only break ties. */
  phases?: number;
  /** Scores come from who took the deal and how it went. */
  deal?: DealRules;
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

/** Hearts: taking all 26 points gives them to everyone else instead. */
function heartsPoints(scores: readonly number[]): number[] {
  return scores.includes(26) ? scores.map((score) => score === 26 ? 0 : 26) : [...scores];
}

/** Rummikub: the winner of a round gains what the others have left beyond their own tiles. */
function rummikubPoints(scores: readonly number[]): number[] {
  const lowest = Math.min(...scores);
  const gained = scores.reduce((sum, score) => sum + score - lowest, 0);
  return scores.map((score) => score === lowest ? gained : lowest - score);
}

export const ROUND_SHEETS: Record<RoundSheetSlug, RoundSheetDefinition> = {
  skyjo: {
    // 12 cards from the deck: 5 × −2 and 7 × −1 at best, 10 × 12 and 2 × 11 at worst.
    minPlayers: 2, maxPlayers: 8, minScore: -17, maxScore: 142, startingRounds: 1, lowestWins: true, ender: true, target: 100,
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
  '6-nimmt': {
    // Every bull head of the deck at worst.
    minPlayers: 2, maxPlayers: 10, minScore: 0, maxScore: 171, startingRounds: 1, lowestWins: true, target: 66,
    rulesUrl: 'https://officialgamerules.org/game-rules/6-nimmt-rules/',
    note: 'Enter the bull heads each player took in the round. The game ends when a player reaches 66, and the lowest total wins. Tied players share the victory.',
  },
  hearts: {
    minPlayers: 3, maxPlayers: 6, minScore: 0, maxScore: 26, startingRounds: 1, lowestWins: true, target: 100,
    points: heartsPoints, roundSum: 26,
    rulesUrl: 'https://rulespal.com/hearts/rulebook',
    note: 'Each heart is 1 point and the queen of spades 13. Enter the points each player took: a player with all 26 scores 0 and everyone else 26. The game ends when a player reaches 100 points, and the lowest total wins.',
  },
  uno: {
    minPlayers: 2, maxPlayers: 10, minScore: 0, maxScore: 999, startingRounds: 1, lowestWins: false, target: 500, maxRounds: 30,
    rulesUrl: 'https://rulespal.com/uno/rulebook',
    note: 'The player who goes out scores the cards left in the other hands: number cards at face value, 20 points for Skip, Reverse and Draw Two, and 50 for wild cards. The first player to reach 500 points wins.',
  },
  rummikub: {
    minPlayers: 2, maxPlayers: 6, minScore: 0, maxScore: 999, startingRounds: 1, lowestWins: false, target: -Infinity, maxRounds: 30,
    points: rummikubPoints, soleLowest: true,
    rulesUrl: 'https://rulespal.com/rummikub/rulebook',
    note: 'Enter the tiles left on each rack, or 0 for the player who went out. A joker counts 30 points. The others lose their points and the winner of the round gains them. Play as many rounds as you agreed; the highest total wins.',
  },
  qwirkle: {
    minPlayers: 2, maxPlayers: 4, minScore: 0, maxScore: 999, startingRounds: 1, lowestWins: false, target: 1, maxRounds: 40,
    rulesUrl: 'https://rulespal.com/qwirkle/rulebook',
    note: 'Enter the points of each turn, or only the final scores. Include 6 bonus points for each Qwirkle and for the first player to run out of tiles. The highest total wins.',
  },
  'phase-10': {
    minPlayers: 2, maxPlayers: 6, minScore: 0, maxScore: 250, startingRounds: 1, lowestWins: true, target: -Infinity, maxRounds: 40, phases: 10,
    rulesUrl: 'https://rulespal.com/phase-10/rulebook',
    note: 'Enter the cards left in each hand and check who completed their phase. Cards 1–9 are 5 points, 10–12 are 10, Skips 15 and Wilds 25. The first player to complete phase 10 wins; if several do in the same round, the lowest total wins.',
  },
  tarot: {
    minPlayers: 3, maxPlayers: 5, minScore: -4000, maxScore: 4000, startingRounds: 1, lowestWins: false, target: -Infinity, maxRounds: 40, deal: TAROT,
    rulesUrl: 'https://www.pagat.com/tarot/frtarot.html',
    note: 'The taker needs 56 points without a bout, 51 with one, 41 with two and 36 with three. With five players, a taker with a partner wins or loses twice the points and the partner once. Play as many deals as you like; the highest total wins.',
  },
  belote: {
    minPlayers: 2, maxPlayers: 2, minScore: 0, maxScore: 270, startingRounds: 1, lowestWins: false, target: 1000, maxRounds: 30, deal: BELOTE,
    rulesUrl: 'https://rulespal.com/belote/rulebook',
    note: 'Enter each team as one player. For classic Belote to 1000 points, without announcements or bids. Include the 10 points of the last trick. The takers need more points than the defenders, with the belote, or the defenders score 162. Taking every trick scores 250. If both teams reach 1000 points, the higher total wins.',
  },
};

export interface SheetRound {
  /** The points on each player's cards or list, before any penalty. */
  scores: number[];
  /** The player who ended a Skyjo round. */
  ender: number | null;
  /** The bids and tricks the scores come from, in the games that have them. */
  entries?: TrickEntry[];
  /** 1 for each player who completed their phase, in Phase 10. */
  phases?: number[];
  /** What the scores of a Tarot or Belote deal come from. */
  deal?: number[];
}

export interface SavedRoundSheetGame {
  id: string;
  ownerUid: string;
  gameSlug: RoundSheetSlug;
  playerNames: string[];
  playerIds: Array<string | null>;
  roundScores: SheetRound[];
  totals: number[];
  /** The phases each player completed, in Phase 10. */
  phases?: number[];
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
  roundPhases?: number[];
  roundDeals?: number[];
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
    ...(rounds.some(({ phases }) => phases) ? { roundPhases: rounds.flatMap(({ phases = [] }) => phases) } : {}),
    ...(rounds.some(({ deal }) => deal) ? { roundDeals: rounds.flatMap(({ deal = [] }) => deal) } : {}),
  };
}

export function fromStoredRounds(stored: StoredRounds, count: number): SheetRound[] {
  const { roundScores, roundEnders, roundBids, roundTricks, roundBonuses, roundPhases, roundDeals } = stored;
  const rounds = roundScores.length / count;
  const dealSize = (roundDeals?.length ?? 0) / rounds;
  return Array.from({ length: rounds }, (_, round) => ({
    scores: roundScores.slice(round * count, (round + 1) * count), ender: roundEnders[round] ?? null,
    ...(roundBids && roundTricks && roundBonuses ? {
      entries: Array.from({ length: count }, (__, player) => round * count + player)
        .map((index) => ({ bid: roundBids[index], tricks: roundTricks[index], bonus: roundBonuses[index] })),
    } : {}),
    ...(roundPhases ? { phases: roundPhases.slice(round * count, (round + 1) * count) } : {}),
    ...(roundDeals ? { deal: roundDeals.slice(round * dealSize, (round + 1) * dealSize) } : {}),
  }));
}

export function isRoundSheetSlug(slug: string): slug is RoundSheetSlug {
  return Object.hasOwn(ROUND_SHEETS, slug);
}

/** The points a round adds to a player's total. */
export function roundPoints(slug: RoundSheetSlug, round: SheetRound, player: number): number {
  const { ender, points } = ROUND_SHEETS[slug];
  if (points) return points(round.scores)[player];
  const score = round.scores[player];
  const doubled = ender && round.ender === player && score > 0
    && round.scores.some((other, index) => index !== player && other <= score);
  return doubled ? score * 2 : score;
}

export function roundTotals(slug: RoundSheetSlug, rounds: SheetRound[]): number[] {
  return rounds[0].scores.map((_, player) => rounds.reduce((sum, round) => sum + roundPoints(slug, round, player), 0));
}

/** The phases each player has completed, or undefined in the games without any. */
export function completedPhases(slug: RoundSheetSlug, rounds: SheetRound[]): number[] | undefined {
  return ROUND_SHEETS[slug].phases
    ? rounds[0].scores.map((_, player) => rounds.reduce((sum, { phases }) => sum + (phases?.[player] ?? 0), 0)) : undefined;
}

/** Orders two players: positive when the first one did better, 0 when they are tied. */
export function compareRoundSheets(slug: RoundSheetSlug, totals: readonly number[], phases: readonly number[] | undefined, a: number, b: number): number {
  return (phases ? phases[a] - phases[b] : 0) || (ROUND_SHEETS[slug].lowestWins ? totals[b] - totals[a] : totals[a] - totals[b]);
}

/** Everyone who shares first place. */
export function roundSheetLeaders(slug: RoundSheetSlug, totals: number[], phases?: number[]): number[] {
  return totals.flatMap((_, player) => totals.every((__, other) => compareRoundSheets(slug, totals, phases, player, other) >= 0) ? [player] : []);
}

export function roundSheetWinner(slug: RoundSheetSlug, totals: number[], phases?: number[]): number | null {
  const leaders = roundSheetLeaders(slug, totals, phases);
  return leaders.length === 1 ? leaders[0] : null;
}

/** The most rounds this many players can enter. */
export function maxRounds(slug: RoundSheetSlug, count: number): number {
  const { bidding, maxRounds: limit = MAX_ROUNDS } = ROUND_SHEETS[slug];
  return bidding?.rounds(count) ?? limit;
}

/** Works out a Tarot or Belote deal. */
export function dealRound({ points }: DealRules, deal: number[], count: number): SheetRound {
  return { scores: points(deal, count), ender: null, deal };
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

/** Whether the entries of a round are possible together, once each of them is on its own. */
export function consistentRound(slug: RoundSheetSlug, scores: readonly number[]): boolean {
  const { roundSum, soleLowest } = ROUND_SHEETS[slug];
  return (roundSum === undefined || scores.reduce((sum, score) => sum + score, 0) === roundSum)
    && (!soleLowest || scores.filter((score) => score === Math.min(...scores)).length === 1);
}

/** `seated` is how many play each round, when some of the players gave up on the way. */
export function validRounds(slug: RoundSheetSlug, rounds: SheetRound[], count: number, seated: (round: number) => number = () => count): boolean {
  const { minScore, maxScore, ender: hasEnder, bidding, deal: dealRules, phases: phaseCount } = ROUND_SHEETS[slug];
  const matches = (scores: number[], expected: SheetRound) => expected.scores.every((score, player) => score === scores[player]);
  return rounds.length >= 1 && rounds.length <= maxRounds(slug, count) && rounds.every(({ scores, ender, entries, deal, phases }, index) => scores.length === seated(index)
    && (bidding ? entries?.length === scores.length && validTricks(bidding, entries, index + 1)
      && matches(scores, trickRound(bidding, entries, index + 1)) : !entries)
    && (dealRules ? !!deal && dealRules.valid(deal, scores.length) && matches(scores, dealRound(dealRules, deal, scores.length)) : !deal)
    && (phaseCount ? phases?.length === scores.length && phases.every((phase) => phase === 0 || phase === 1) : !phases)
    && scores.every((score) => Number.isInteger(score) && score >= minScore && score <= maxScore)
    && consistentRound(slug, scores)
    && (hasEnder ? ender !== null && Number.isInteger(ender) && ender >= 0 && ender < scores.length : ender === null))
    && (rounds.some(({ scores }) => scores.length !== count) || (completedPhases(slug, rounds)?.every((phases) => phases <= phaseCount!) ?? true));
}

export function isRoundSheetComplete(slug: RoundSheetSlug, totals: number[], rounds: number, phases?: number[]): boolean {
  const { target, playOffTies, bidding, phases: phaseCount } = ROUND_SHEETS[slug];
  if (bidding) return rounds === bidding.rounds(totals.length);
  if (phaseCount) return !!phases?.includes(phaseCount);
  return totals.some((total) => total >= target) && (!playOffTies || roundSheetWinner(slug, totals) !== null);
}
