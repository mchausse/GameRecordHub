export const GOODS = ['brick', 'food', 'tools', 'wine', 'cloth'] as const;
export type Good = typeof GOODS[number];
export type GoodCounts = Record<Good, number>;
export type God = 'vesta' | 'jupiter' | 'saturnus' | 'mercurius' | 'mars';
export type ConcordiaCategory = God | 'minerva';
export type ConcordiaMode = 'calculated' | 'manual';
export type ConcordiaManualScore = Record<ConcordiaCategory, number>;

export interface ConcordiaPlayerScore {
  coins: number;
  goods: GoodCounts;
  houses: GoodCounts;
  provinces: number;
  colonists: number;
  cards: Record<God, number>;
  specialists: GoodCounts;
}

export interface SavedConcordiaGame {
  id: string;
  ownerUid: string;
  gameSlug: 'concordia';
  playerNames: string[];
  playerIds: Array<string | null>;
  scoringMode: ConcordiaMode;
  scores: ConcordiaManualScore[];
  calculatedScores?: ConcordiaPlayerScore[];
  totals: number[];
  concordiaHolder: number;
  praefectusHolder: number;
  winnerIndex: number;
  winnerName: string;
  winnerPlayerId: string | null;
  completedAt: Date;
  createdAt: Date;
}

const GOOD_VALUES: GoodCounts = { brick: 3, food: 4, tools: 5, wine: 6, cloth: 7 };
const GODS: God[] = ['vesta', 'jupiter', 'saturnus', 'mercurius', 'mars'];
const emptyGoods = (): GoodCounts => ({ brick: 0, food: 0, tools: 0, wine: 0, cloth: 0 });

export function emptyConcordiaScore(): ConcordiaPlayerScore {
  return {
    coins: 0, goods: emptyGoods(), houses: emptyGoods(), provinces: 0, colonists: 0,
    cards: { vesta: 0, jupiter: 0, saturnus: 0, mercurius: 0, mars: 0 },
    specialists: emptyGoods(),
  };
}

export function emptyConcordiaManualScore(): ConcordiaManualScore {
  return { vesta: 0, jupiter: 0, saturnus: 0, mercurius: 0, mars: 0, minerva: 0 };
}

export function concordiaBreakdown(score: ConcordiaPlayerScore, hasConcordia: boolean): Record<God | 'minerva' | 'concordia', number> {
  const wealth = score.coins + GOODS.reduce((sum, good) => sum + score.goods[good] * GOOD_VALUES[good], 0);
  const nonBrick = GOODS.filter((good) => good !== 'brick').reduce((sum, good) => sum + score.houses[good], 0);
  const types = GOODS.filter((good) => score.houses[good] > 0).length;
  return {
    vesta: Math.floor(wealth / 10) * score.cards.vesta,
    jupiter: nonBrick * score.cards.jupiter,
    saturnus: score.provinces * score.cards.saturnus,
    mercurius: types * 2 * score.cards.mercurius,
    mars: score.colonists * 2 * score.cards.mars,
    minerva: GOODS.reduce((sum, good) => sum + score.houses[good] * score.specialists[good], 0),
    concordia: hasConcordia ? 7 : 0,
  };
}

export function concordiaTotal(score: ConcordiaPlayerScore, hasConcordia: boolean): number {
  const breakdown = concordiaBreakdown(score, hasConcordia);
  return [...GODS, 'minerva' as const, 'concordia' as const].reduce((sum, key) => sum + breakdown[key], 0);
}

export function concordiaManualTotal(score: ConcordiaManualScore, hasConcordia: boolean): number {
  return [...GODS, 'minerva' as const].reduce((sum, key) => sum + score[key], hasConcordia ? 7 : 0);
}

// Players are entered in clockwise order; the Praefectus passes to the right.
export function determineConcordiaWinner(totals: number[], praefectusHolder: number): number {
  const high = Math.max(...totals);
  for (let offset = 0; offset < totals.length; offset++) {
    const index = (praefectusHolder - offset + totals.length) % totals.length;
    if (totals[index] === high) return index;
  }
  throw new Error('Cannot determine a Concordia winner.');
}
