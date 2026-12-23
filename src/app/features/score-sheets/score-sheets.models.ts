export type ScoreSheetSlug = 'azul' | 'harmonies' | 'wingspan' | 'clank-catacombs'
  | 'targi' | 'its-a-wonderful-world' | 'hansa-teutonica' | 'zenith' | 'catan-duel' | 'catan' | 'mlem' | 'dice-hospital';
export type ClankOutcome = 'escaped' | 'rescued' | 'lost';

export interface ScoreSheetField {
  label: string;
  max: number;
  multiplier: number;
  /** Zero unless the game always starts with some. */
  min?: number;
  /** Points for each value when they are not proportional. Higher values earn the last entry. */
  points?: readonly number[];
  /** Explains how the value scores, instead of the multiplier. */
  hint?: string;
  /** Only one player can have it, so it is a checkbox worth 0 or 1. */
  unique?: boolean;
  /** Scores nothing and only breaks ties. */
  tieOnly?: boolean;
}

export interface ScoreSheetDefinition {
  name: string;
  minPlayers: number;
  maxPlayers: number;
  fields: readonly ScoreSheetField[];
  /** The separate tie-break entry of the games that have one. Other games compute it from their fields. */
  tieLabel?: string;
  rulesUrl: string;
  note: string;
  /** Replaces the sum of the fields when some of them multiply each other. */
  total?: (values: readonly number[]) => number;
  /** Computes the tie-break from the fields. The higher one wins. */
  tieBreak?: (values: readonly number[]) => number;
  /** Rules between the values of one player. */
  valid?: (values: readonly number[]) => boolean;
  /** The game only ends when a player has this many points. */
  target?: number;
  /** The tie-break is 1 for the player who met a victory condition, whatever the totals are. */
  suddenVictory?: boolean;
}

const HANSA_MARKERS = [0, 1, 3, 3, 6, 6, 10, 10, 15, 15, 21];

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
    note: 'Escape adds 20 mastery points. Do not include mastery in other token points. A player without an artifact or knocked out in the Depths scores zero.',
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
    note: 'Enter the track score after all round penalties, before final bonuses.',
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
    note: 'Enter the points for each landscape and animal category.',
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
    note: 'Enter the points on your score pad. Solo scores do not include an Automa result.',
  },
  targi: {
    name: 'Targi', minPlayers: 2, maxPlayers: 2,
    rulesUrl: 'https://yucata.de/en/Rules/Targi',
    fields: [
      { label: 'Victory point tokens', max: 99, multiplier: 1, hint: 'Add up the crosses.' },
      { label: 'Tribe card points', max: 99, multiplier: 1, hint: 'Add up the crosses.' },
      { label: 'Tribe card bonuses', max: 99, multiplier: 1 },
      { label: 'Rows with 4 identical symbols', max: 3, multiplier: 4 },
      { label: 'Rows with 4 different symbols', max: 3, multiplier: 2 },
      { label: 'Gold left', max: 99, multiplier: 0, tieOnly: true },
      { label: 'Goods left', max: 99, multiplier: 0, tieOnly: true },
    ],
    note: 'Only complete rows of 4 tribe cards score. Tied scores are decided by gold left, then by goods left.',
    valid: (values) => values[3] + values[4] <= 3,
    tieBreak: (values) => values[5] * 100 + values[6],
  },
  'its-a-wonderful-world': {
    name: 'It’s a Wonderful World', minPlayers: 1, maxPlayers: 5,
    rulesUrl: 'https://en.doc.boardgamearena.com/Gamehelpitsawonderfulworld',
    fields: [
      { label: 'Points printed on cards', max: 999, multiplier: 1 },
      { label: 'Points per card type', max: 999, multiplier: 1, hint: 'Add up the combo cards.' },
      { label: 'Financier tokens', max: 99, multiplier: 1 },
      { label: 'Bonus points per Financier', max: 99, multiplier: 1, hint: '× Financiers' },
      { label: 'General tokens', max: 99, multiplier: 1 },
      { label: 'Bonus points per General', max: 99, multiplier: 1, hint: '× Generals' },
      { label: 'Cards in the empire', max: 999, multiplier: 0, tieOnly: true },
    ],
    note: 'Each Financier and General is worth 1 point plus the bonuses of your cards. Tied scores are decided by cards in the empire, then by Financier and General tokens.',
    total: (values) => values[0] + values[1] + values[2] * (1 + values[3]) + values[4] * (1 + values[5]),
    tieBreak: (values) => values[6] * 1000 + values[2] + values[4],
  },
  'hansa-teutonica': {
    name: 'Hansa Teutonica', minPlayers: 2, maxPlayers: 5,
    rulesUrl: 'https://ultraboardgames.com/hansa-teutonica/game-rules.php',
    fields: [
      { label: 'Prestige track points', max: 999, multiplier: 1 },
      { label: 'Fully developed abilities', max: 4, multiplier: 4, hint: '× 4, without Town Keys' },
      { label: 'Bonus markers collected', max: 99, multiplier: 1, points: HANSA_MARKERS,
        hint: '1: 1, 2–3: 3, 4–5: 6, 6–7: 10, 8–9: 15, 10+: 21' },
      { label: 'Controlled cities', max: 99, multiplier: 2 },
      { label: 'Coellen table points', max: 35, multiplier: 1 },
      { label: 'Offices in the largest network', max: 99, multiplier: 1 },
      { label: 'Town Keys value', min: 1, max: 4, multiplier: 1, hint: '× offices in the network' },
      { label: 'Actions upgrades', max: 4, multiplier: 0, tieOnly: true },
    ],
    note: 'Count used and unused bonus markers. Tied scores are decided by the fewest Actions upgrades, then by network points.',
    total: (values) => values[0] + values[1] * 4 + HANSA_MARKERS[Math.min(values[2], 10)] + values[3] * 2 + values[4]
      + values[5] * values[6],
    tieBreak: (values) => (4 - values[7]) * 1000 + values[5] * values[6],
  },
  zenith: {
    name: 'Zenith', minPlayers: 2, maxPlayers: 2,
    rulesUrl: 'https://en.boardgamearena.com/gamepanel?game=zenith',
    fields: ['Mercury', 'Venus', 'Terra', 'Mars', 'Jupiter'].map((planet) => ({ label: `${planet} discs`, max: 3, multiplier: 1 })),
    note: 'The first player with 3 discs of one planet, discs of 4 different planets or 5 discs in total wins. In team games, enter each team as one player.',
    tieBreak: (values) => Number(values.some((value) => value >= 3) || values.filter((value) => value > 0).length >= 4
      || values.reduce((sum, value) => sum + value, 0) >= 5),
    suddenVictory: true,
  },
  'catan-duel': {
    name: 'Catan Duel', minPlayers: 2, maxPlayers: 2,
    rulesUrl: 'https://www.catan.com/rivals-catan',
    fields: [
      { label: 'Settlements', max: 9, multiplier: 1 },
      { label: 'Cities', max: 9, multiplier: 2 },
      { label: 'Points on other cards', max: 99, multiplier: 1 },
      { label: 'Trade advantage', max: 1, multiplier: 1, unique: true },
      { label: 'Strength advantage', max: 1, multiplier: 1, unique: true },
      { label: 'Played the last turn', max: 1, multiplier: 0, unique: true, tieOnly: true },
    ],
    note: 'Play to 7 points in the introductory game, 12 in a theme game or 13 in the Duel of the Princes. A settlement under a city does not count.',
    tieBreak: (values) => values[5],
    target: 7,
  },
  catan: {
    name: 'Catan', minPlayers: 3, maxPlayers: 6,
    rulesUrl: 'https://en.doc.boardgamearena.com/Gamehelpcatan',
    fields: [
      { label: 'Settlements', max: 5, multiplier: 1 },
      { label: 'Cities', max: 4, multiplier: 2 },
      { label: 'Victory point cards', max: 5, multiplier: 1 },
      { label: 'Longest Road', max: 1, multiplier: 2, unique: true },
      { label: 'Largest Army', max: 1, multiplier: 2, unique: true },
      { label: 'Played the last turn', max: 1, multiplier: 0, unique: true, tieOnly: true },
    ],
    note: 'The game ends when a player has 10 points on their own turn.',
    tieBreak: (values) => values[5],
    target: 10,
  },
  mlem: {
    name: 'MLEM: Space Agency', minPlayers: 2, maxPlayers: 5,
    rulesUrl: 'https://rulespal.com/mlem-space-agency/rulebook',
    fields: [
      { label: 'Moon points', max: 999, multiplier: 1 },
      { label: 'Planet points', max: 999, multiplier: 1 },
      { label: 'Deep space points', max: 999, multiplier: 1 },
      { label: 'Goal tokens', max: 4, multiplier: 5 },
      { label: 'Exploration token points', max: 99, multiplier: 1 },
      { label: 'Secret missions completed', max: 3, multiplier: 1, points: [0, 2, 5, 10], hint: '1: 2, 2: 5, 3: 10' },
      { label: 'UFO token points', max: 99, multiplier: 1 },
    ],
    note: 'Include doubled points from your cats in the moon, planet and deep space points. Leave parts you did not play with at 0. Tied players share the victory.',
    tieBreak: () => 0,
  },
  'dice-hospital': {
    name: 'Dice Hospital', minPlayers: 1, maxPlayers: 4,
    rulesUrl: 'https://rulespal.com/dice-hospital/rulebook',
    fields: [
      { label: 'Score track before final scoring', max: 999, multiplier: 1 },
      { label: 'Blood bags left', max: 99, multiplier: 1 },
      { label: 'Fatalities', max: 99, multiplier: -2 },
      { label: 'Patients left in the hospital', max: 12, multiplier: 0, tieOnly: true },
      { label: 'Total value of the dice left', max: 72, multiplier: 0, tieOnly: true },
    ],
    note: 'The score track includes discharged patients and empty hospital bonuses. Tied scores are decided by the fewest patients left, then by the highest total on their dice. In solo games, include medical reports in the score track.',
    tieBreak: (values) => (12 - values[3]) * 100 + values[4],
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

export function isScoreSheetSlug(slug: string): slug is ScoreSheetSlug {
  return Object.hasOwn(SCORE_SHEETS, slug);
}

export function validScoreSheetScore(slug: ScoreSheetSlug, score: ScoreSheetScore): boolean {
  const { fields, tieBreak, valid } = SCORE_SHEETS[slug];
  if (score.values.length !== fields.length || !score.values.every((value, index) =>
    Number.isInteger(value) && value >= (fields[index].min ?? 0) && value <= fields[index].max)) return false;
  if (tieBreak) return score.tieBreak === tieBreak(score.values) && (!valid || valid(score.values));
  return Number.isInteger(score.tieBreak) && score.tieBreak >= 0 && score.tieBreak <= 999
    && (slug !== 'azul' || score.tieBreak === score.values[1])
    && (slug !== 'clank-catacombs' || (
      (score.outcome === 'lost' && score.tieBreak === 0)
      || ((score.outcome === 'escaped' || score.outcome === 'rescued')
        && score.values[0] > 0 && score.tieBreak === score.values[0])));
}

export function scoreSheetTotal(slug: ScoreSheetSlug, score: ScoreSheetScore): number {
  if (slug === 'clank-catacombs' && score.outcome === 'lost') return 0;
  const { fields, total } = SCORE_SHEETS[slug];
  if (total) return total(score.values);
  return fields.reduce((sum, field, index) => sum + (field.points
    ? field.points[Math.min(score.values[index], field.points.length - 1)] : field.multiplier * score.values[index]),
    slug === 'clank-catacombs' && score.outcome === 'escaped' ? 20 : 0);
}

/** Orders two players: positive when the first one did better, 0 when they are tied. */
export function compareScoreSheets(slug: ScoreSheetSlug, a: ScoreSheetScore, b: ScoreSheetScore): number {
  return (SCORE_SHEETS[slug].suddenVictory ? 0 : scoreSheetTotal(slug, a) - scoreSheetTotal(slug, b)) || a.tieBreak - b.tieBreak;
}

export function scoreSheetWinner(slug: ScoreSheetSlug, scores: ScoreSheetScore[]): number | null {
  if (scores.length < 2) return null;
  const leader = scoreSheetLeaderIndex(slug, scores);
  const tied = scores.some((score, index) => index !== leader && compareScoreSheets(slug, score, scores[leader]) === 0);
  return tied ? null : leader;
}

export function scoreSheetLeaderIndex(slug: ScoreSheetSlug, scores: ScoreSheetScore[]): number {
  return scores.reduce((leader, score, index) => compareScoreSheets(slug, score, scores[leader]) > 0 ? index : leader, 0);
}

/** Why valid entries are not a finished game yet, as a translation key, or null when they are. */
export function scoreSheetIssue(slug: ScoreSheetSlug, scores: ScoreSheetScore[]): { key: string; count: number } | null {
  const { fields, target, suddenVictory } = SCORE_SHEETS[slug];
  if (fields.some((field, index) => field.unique && scores.reduce((sum, score) => sum + score.values[index], 0) > 1)) {
    return { key: 'Correct the invalid score fields.', count: 1 };
  }
  if (target && scores.every((score) => scoreSheetTotal(slug, score) < target)) {
    return { key: '{{count}} points needed to finish', count: target };
  }
  if (suddenVictory && scores.filter((score) => score.tieBreak === 1).length !== 1) {
    return { key: 'Exactly one player must meet a victory condition.', count: 1 };
  }
  return null;
}
