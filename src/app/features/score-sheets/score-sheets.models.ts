export type ScoreSheetSlug = 'azul' | 'harmonies' | 'wingspan' | 'clank-catacombs'
  | 'targi' | 'its-a-wonderful-world' | 'hansa-teutonica' | 'zenith' | 'catan-duel' | 'catan' | 'mlem' | 'dice-hospital'
  | 'ticket-to-ride' | 'carcassonne' | 'terraforming-mars' | 'ark-nova' | 'dune-imperium-uprising' | 'everdell'
  | '7-wonders' | '7-wonders-duel';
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
  /** A checkbox worth 0 or 1 that several players can have. */
  shared?: boolean;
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
  /** One player can win outright whatever the totals are, which adds SUPREMACY to their tie-break. */
  supremacy?: boolean;
}

/** Above every other tie-break of the games that can be won outright. */
export const SUPREMACY = 1000;

/** Ark Nova: the appeal that this many conservation points replace. */
function conservationAppeal(points: number): number {
  return points * 2 + Math.max(0, points - 10);
}

/** 7 Wonders: each symbol scores the square of its count, and each set of three different ones 7 points. */
function sciencePoints(symbols: readonly number[]): number {
  return symbols.reduce((sum, count) => sum + count * count, 7 * Math.min(...symbols));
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
  'ticket-to-ride': {
    name: 'Ticket to Ride', minPlayers: 2, maxPlayers: 5,
    rulesUrl: 'https://cdn.svc.asmodee.net/production-daysofwonder/uploads/2024/07/7201-T2R-Rules-EN-20240423_LOWRES.pdf',
    fields: [
      { label: 'Route points', max: 999, multiplier: 1 },
      { label: 'Completed ticket points', max: 999, multiplier: 1 },
      { label: 'Failed ticket points', max: 999, multiplier: -1, hint: 'Subtracted from the total.' },
      { label: 'Longest path', max: 1, multiplier: 10, shared: true },
      { label: 'Completed tickets', max: 99, multiplier: 0, tieOnly: true },
    ],
    note: 'Every player tied for the longest path gets its 10 points. Tied scores are decided by the most completed tickets, then by the longest path.',
    tieBreak: (values) => values[4] * 2 + values[3],
  },
  carcassonne: {
    name: 'Carcassonne', minPlayers: 2, maxPlayers: 5,
    rulesUrl: 'https://en.doc.boardgamearena.com/Gamehelpcarcassonne',
    fields: [
      { label: 'Score track before final scoring', max: 999, multiplier: 1 },
      { label: 'Unfinished road points', max: 999, multiplier: 1 },
      { label: 'Unfinished city points', max: 999, multiplier: 1 },
      { label: 'Unfinished monastery points', max: 999, multiplier: 1 },
      { label: 'Completed cities next to your fields', max: 99, multiplier: 3 },
    ],
    note: 'Unfinished features score 1 point per tile, plus 1 per coat of arms in a city and 1 per tile around a monastery. Count a city once for each of your fields it touches. Tied players share the victory.',
    tieBreak: () => 0,
  },
  'terraforming-mars': {
    name: 'Terraforming Mars', minPlayers: 1, maxPlayers: 5,
    rulesUrl: 'https://rules.dized.com/terraforming-mars/rule/game-end-and-scoring/final-scoring',
    fields: [
      { label: 'Terraform rating', max: 999, multiplier: 1 },
      { label: 'Milestones claimed', max: 3, multiplier: 5 },
      { label: 'Award points', max: 15, multiplier: 1, hint: '5 for first place, 2 for second' },
      { label: 'Greenery tiles', max: 99, multiplier: 1 },
      { label: 'Greenery tiles next to your cities', max: 999, multiplier: 1, hint: 'Count them for each city.' },
      { label: 'Card points', max: 999, multiplier: 1 },
      { label: 'MegaCredits left', max: 9999, multiplier: 0, tieOnly: true },
    ],
    note: 'Awards give no second place with two players. Card points include resources on cards and negative points. Tied scores are decided by MegaCredits left.',
    tieBreak: (values) => values[6],
  },
  'ark-nova': {
    name: 'Ark Nova', minPlayers: 1, maxPlayers: 4,
    rulesUrl: 'https://www.feuerland-spiele.de/fileadmin/game/Arche_Nova/Arche_Nova_Rules_EN_Low_2022_01.pdf',
    fields: [
      { label: 'Appeal', max: 999, multiplier: 1 },
      { label: 'Conservation points', max: 99, multiplier: 1, hint: '× 2 up to 10, then × 3' },
      { label: 'Conservation projects supported', max: 99, multiplier: 0, tieOnly: true },
    ],
    note: 'Include the points of your final scoring cards. The total is your appeal above the target of your conservation points, so it can be negative. On boards that print the newer scores, those are 100 points higher. Tied scores are decided by conservation projects supported.',
    total: (values) => values[0] + conservationAppeal(values[1]) - 114,
    tieBreak: (values) => values[2],
  },
  'dune-imperium-uprising': {
    name: 'Dune: Imperium – Uprising', minPlayers: 1, maxPlayers: 4,
    rulesUrl: 'https://www.rulespal.com/dune-imperium-uprising/rulebook',
    fields: [
      { label: 'Victory points', max: 99, multiplier: 1 },
      { label: 'Spice left', max: 99, multiplier: 0, tieOnly: true },
      { label: 'Solari left', max: 99, multiplier: 0, tieOnly: true },
      { label: 'Water left', max: 99, multiplier: 0, tieOnly: true },
      { label: 'Troops in the garrison', max: 99, multiplier: 0, tieOnly: true },
      { label: 'Last to take a Reveal turn', max: 1, multiplier: 0, unique: true, tieOnly: true },
    ],
    note: 'Include points from Endgame Intrigue cards. Tied scores are decided by spice, then Solari, water, troops in the garrison and the latest Reveal turn. Solo scores do not include the Rivals.',
    tieBreak: (values) => (((values[1] * 100 + values[2]) * 100 + values[3]) * 100 + values[4]) * 2 + values[5],
  },
  everdell: {
    name: 'Everdell', minPlayers: 1, maxPlayers: 4,
    rulesUrl: 'https://rules.dized.com/everdell/rule/player-turn/end-game',
    fields: [
      { label: 'Points printed on cards', max: 999, multiplier: 1 },
      { label: 'Point tokens', max: 999, multiplier: 1 },
      { label: 'Purple card bonuses', max: 999, multiplier: 1 },
      { label: 'Journey points', max: 99, multiplier: 1 },
      { label: 'Event points', max: 999, multiplier: 1 },
      { label: 'Events achieved', max: 99, multiplier: 0, tieOnly: true },
      { label: 'Resources left', max: 999, multiplier: 0, tieOnly: true },
    ],
    note: 'Include point tokens placed on cards. Tied scores are decided by events achieved, then by resources left.',
    tieBreak: (values) => values[5] * 1000 + values[6],
  },
  '7-wonders': {
    name: '7 Wonders', minPlayers: 3, maxPlayers: 7,
    rulesUrl: 'https://en.doc.boardgamearena.com/Gamehelpsevenwonders',
    fields: [
      { label: 'Military victory points', max: 99, multiplier: 1 },
      { label: 'Defeat tokens', max: 99, multiplier: -1 },
      { label: 'Coins left', max: 999, multiplier: 1, hint: '1 point per 3 coins' },
      { label: 'Wonder points', max: 99, multiplier: 1 },
      { label: 'Civilian card points', max: 99, multiplier: 1, hint: 'Blue cards' },
      { label: 'Commercial card points', max: 99, multiplier: 1, hint: 'Yellow cards' },
      { label: 'Guild card points', max: 99, multiplier: 1, hint: 'Purple cards' },
      { label: 'Compass symbols', max: 20, multiplier: 1, hint: 'Squared, plus 7 per set of 3 different symbols' },
      { label: 'Gear symbols', max: 20, multiplier: 1, hint: 'Squared, plus 7 per set of 3 different symbols' },
      { label: 'Tablet symbols', max: 20, multiplier: 1, hint: 'Squared, plus 7 per set of 3 different symbols' },
    ],
    note: 'Count a symbol of your choice as the one that scores the most. Tied scores are decided by coins left.',
    total: (values) => values[0] - values[1] + Math.floor(values[2] / 3) + values[3] + values[4] + values[5] + values[6]
      + sciencePoints(values.slice(7)),
    tieBreak: (values) => values[2],
  },
  '7-wonders-duel': {
    name: '7 Wonders Duel', minPlayers: 2, maxPlayers: 2,
    rulesUrl: 'https://rulespal.com/7-wonders-duel/rulebook',
    fields: [
      { label: 'Civilian card points', max: 99, multiplier: 1, hint: 'Blue cards' },
      { label: 'Scientific card points', max: 99, multiplier: 1, hint: 'Green cards' },
      { label: 'Commercial card points', max: 99, multiplier: 1, hint: 'Yellow cards' },
      { label: 'Guild card points', max: 99, multiplier: 1, hint: 'Purple cards' },
      { label: 'Wonder points', max: 99, multiplier: 1 },
      { label: 'Progress token points', max: 99, multiplier: 1 },
      { label: 'Military points', max: 10, multiplier: 1, hint: '0, 2, 5 or 10' },
      { label: 'Coins left', max: 999, multiplier: 1, hint: '1 point per 3 coins' },
      { label: 'Military or scientific supremacy', max: 1, multiplier: 0, unique: true, hint: 'Wins the game whatever the scores are.' },
    ],
    note: 'After a supremacy, you can leave the points at 0. Tied scores are decided by civilian card points; if they are level too, the victory is shared.',
    valid: (values) => [0, 2, 5, 10].includes(values[6]),
    total: (values) => values.slice(0, 7).reduce((sum, value) => sum + value, Math.floor(values[7] / 3)),
    tieBreak: (values) => values[8] * SUPREMACY + values[0],
    supremacy: true,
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
  const { suddenVictory, supremacy } = SCORE_SHEETS[slug];
  const outright = suddenVictory || (supremacy && Math.max(a.tieBreak, b.tieBreak) >= SUPREMACY);
  return (outright ? 0 : scoreSheetTotal(slug, a) - scoreSheetTotal(slug, b)) || a.tieBreak - b.tieBreak;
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
