export type ScoreSheetSlug = 'azul' | 'harmonies' | 'wingspan' | 'clank-catacombs';
export type ClankOutcome = 'escaped' | 'rescued' | 'lost';

export interface ScoreSheetField {
  label: string;
  max: number;
  multiplier: number;
}

export interface ScoreSheetDefinition {
  name: string;
  minPlayers: number;
  maxPlayers: number;
  fields: readonly ScoreSheetField[];
  tieLabel: string;
  rulesUrl: string;
}

export const SCORE_SHEETS: Record<ScoreSheetSlug, ScoreSheetDefinition> = {
  'clank-catacombs': {
    name: 'Clank! Catacombs', minPlayers: 2, maxPlayers: 4,
    rulesUrl: 'https://www.direwolfdigital.com/clank-catacombs/',
    fields: [
      { label: 'Artifact points', max: 999, multiplier: 1 },
      { label: 'Gold', max: 999, multiplier: 1 },
      { label: 'Other token points', max: 999, multiplier: 1 },
      { label: 'Card points', max: 999, multiplier: 1 },
    ],
    tieLabel: 'Artifact points',
  },
  azul: {
    name: 'Azul', minPlayers: 2, maxPlayers: 4,
    rulesUrl: 'https://en.doc.boardgamearena.com/Gamehelpazul',
    fields: [
      { label: 'Score track before final bonuses', max: 999, multiplier: 1 },
      { label: 'Completed horizontal rows', max: 5, multiplier: 2 },
      { label: 'Completed vertical columns', max: 5, multiplier: 7 },
      { label: 'Completed color sets', max: 5, multiplier: 10 },
    ],
    tieLabel: 'Completed horizontal rows',
  },
  harmonies: {
    name: 'Harmonies', minPlayers: 1, maxPlayers: 4,
    rulesUrl: 'https://en.doc.boardgamearena.com/Gamehelpharmonies',
    fields: [
      { label: 'Mountain points', max: 999, multiplier: 1 },
      { label: 'Tree points', max: 999, multiplier: 1 },
      { label: 'Field points', max: 999, multiplier: 1 },
      { label: 'Building points', max: 999, multiplier: 1 },
      { label: 'Water points', max: 999, multiplier: 1 },
      { label: 'Animal points', max: 999, multiplier: 1 },
    ],
    tieLabel: 'Animal cubes placed',
  },
  wingspan: {
    name: 'Wingspan', minPlayers: 1, maxPlayers: 5,
    rulesUrl: 'https://en.doc.boardgamearena.com/Gamehelpwingspan',
    fields: [
      { label: 'Bird points', max: 999, multiplier: 1 },
      { label: 'Bonus card points', max: 999, multiplier: 1 },
      { label: 'End-of-round goal points', max: 999, multiplier: 1 },
      { label: 'Eggs', max: 999, multiplier: 1 },
      { label: 'Cached food', max: 999, multiplier: 1 },
      { label: 'Tucked cards', max: 999, multiplier: 1 },
    ],
    tieLabel: 'Unused food tokens',
  },
};

export interface ScoreSheetScore {
  values: number[];
  tieBreak: number;
  outcome?: ClankOutcome;
}

export interface SavedScoreSheetGame {
  id: string;
  ownerUid: string;
  gameSlug: ScoreSheetSlug;
  playerNames: string[];
  playerIds: Array<string | null>;
  scores: ScoreSheetScore[];
  totals: number[];
  leaderIndex: number;
  winnerIndex: number | null;
  winnerName: string;
  winnerPlayerId: string | null;
  completedAt: Date;
  createdAt: Date;
}

export function validScoreSheetScore(slug: ScoreSheetSlug, score: ScoreSheetScore): boolean {
  const fields = SCORE_SHEETS[slug].fields;
  return score.values.length === fields.length
    && score.values.every((value, index) => Number.isInteger(value) && value >= 0 && value <= fields[index].max)
    && Number.isInteger(score.tieBreak) && score.tieBreak >= 0 && score.tieBreak <= 999
    && (slug !== 'azul' || score.tieBreak === score.values[1])
    && (slug !== 'clank-catacombs' || (
      (score.outcome === 'lost' && score.tieBreak === 0)
      || ((score.outcome === 'escaped' || score.outcome === 'rescued')
        && score.values[0] > 0 && score.tieBreak === score.values[0])));
}

export function scoreSheetTotal(slug: ScoreSheetSlug, score: ScoreSheetScore): number {
  if (slug === 'clank-catacombs' && score.outcome === 'lost') return 0;
  return SCORE_SHEETS[slug].fields.reduce((sum, field, index) => sum + field.multiplier * score.values[index],
    slug === 'clank-catacombs' && score.outcome === 'escaped' ? 20 : 0);
}

export function scoreSheetWinner(slug: ScoreSheetSlug, scores: ScoreSheetScore[]): number | null {
  if (scores.length < 2) return null;
  const totals = scores.map((score) => scoreSheetTotal(slug, score));
  const highest = Math.max(...totals);
  const leaders = scores.map((_, index) => index).filter((index) => totals[index] === highest);
  const bestTieBreak = Math.max(...leaders.map((index) => scores[index].tieBreak));
  const winners = leaders.filter((index) => scores[index].tieBreak === bestTieBreak);
  return winners.length === 1 ? winners[0] : null;
}

export function scoreSheetLeaderIndex(slug: ScoreSheetSlug, scores: ScoreSheetScore[]): number {
  return scores.reduce((leader, score, index) => {
    const total = scoreSheetTotal(slug, score);
    const best = scoreSheetTotal(slug, scores[leader]);
    return total > best || (total === best && score.tieBreak > scores[leader].tieBreak) ? index : leader;
  }, 0);
}
