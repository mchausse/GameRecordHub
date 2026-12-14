export interface DominionScore {
  estates: number;
  duchies: number;
  provinces: number;
  curses: number;
  gardens: number;
  deckSize: number;
  adjustment: number;
  turns: number | null;
}

export type DominionInput = { [K in keyof DominionScore]: DominionScore[K] | null };

export interface SavedDominionGame {
  id: string;
  ownerUid: string;
  gameSlug: 'dominion';
  playerNames: string[];
  playerIds: Array<string | null>;
  scores: DominionScore[];
  totals: number[];
  turns: Array<number | null>;
  winnerIndex: number;
  tied: boolean;
  winnerName: string;
  winnerPlayerId: string | null;
  completedAt: Date;
  createdAt: Date;
}

export function emptyDominionScore(): DominionInput {
  return { estates: 0, duchies: 0, provinces: 0, curses: 0, gardens: 0, deckSize: 0, adjustment: 0, turns: null };
}

function integerInRange(value: number | null, min: number, max: number): value is number {
  return value !== null && Number.isSafeInteger(value) && value >= min && value <= max;
}

export function isValidDominionScore(score: DominionInput): score is DominionScore {
  return integerInRange(score.estates, 0, 999)
    && integerInRange(score.duchies, 0, 999)
    && integerInRange(score.provinces, 0, 999)
    && integerInRange(score.curses, 0, 999)
    && integerInRange(score.gardens, 0, 999)
    && integerInRange(score.deckSize, 0, 9999)
    && integerInRange(score.adjustment, -9999, 9999)
    && (score.turns === null || integerInRange(score.turns, 1, 9999))
    && (score.gardens === 0 || score.deckSize >= score.estates + score.duchies + score.provinces + score.curses + score.gardens);
}

export function dominionTotal(score: DominionScore): number {
  return score.estates + 3 * score.duchies + 6 * score.provinces - score.curses
    + score.gardens * Math.floor(score.deckSize / 10) + score.adjustment;
}

// A null result means the players tied on points have not all supplied turns.
export function determineDominionWinner(scores: DominionScore[]): { winnerIndex: number; tied: boolean } | null {
  const totals = scores.map(dominionTotal);
  const highest = Math.max(...totals);
  const leaders = scores.map((_, index) => index).filter((index) => totals[index] === highest);
  if (leaders.length === 1) return { winnerIndex: leaders[0], tied: false };
  const turns = leaders.map((index) => scores[index].turns);
  if (!turns.every((value): value is number => value !== null)) return null;
  const fewestTurns = Math.min(...turns);
  const winners = leaders.filter((index) => scores[index].turns === fewestTurns);
  return { winnerIndex: winners[0], tied: winners.length > 1 };
}
