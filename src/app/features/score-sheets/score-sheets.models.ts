import { FANTASY_REALMS_CALCULATOR } from '../fantasy-realms/fantasy-realms.models';
import { CASCADIA_CALCULATOR, FOREST_SHUFFLE_CALCULATOR, HARMONIES_CALCULATOR, KINGDOMINO_CALCULATOR, SUSHI_GO_CALCULATOR, SheetCalculator, habitatBonus, puddingPoints } from './sheet-calculators';

export type ScoreSheetSlug = 'azul' | 'harmonies' | 'wingspan' | 'clank-catacombs'
  | 'targi' | 'its-a-wonderful-world' | 'hansa-teutonica' | 'zenith' | 'catan-duel' | 'catan' | 'mlem' | 'dice-hospital'
  | 'ticket-to-ride' | 'carcassonne' | 'terraforming-mars' | 'ark-nova' | 'dune-imperium-uprising' | 'everdell'
  | '7-wonders' | '7-wonders-duel' | 'agricola' | 'scythe' | 'cascadia' | 'sushi-go' | 'sushi-go-party' | 'fantasy-realms'
  | 'splendor' | 'splendor-duel' | 'kingdomino' | 'qwixx' | 'yahtzee' | 'patchwork' | 'forest-shuffle' | 'calico' | 'point-salad' | 'faraway'
  | 'great-western-trail' | 'lost-ruins-of-arnak' | 'brass-birmingham' | 'viticulture' | 'earth' | 'seti';
export type ClankOutcome = 'escaped' | 'rescued' | 'lost';

export interface ScoreSheetField {
  label: string;
  max: number;
  multiplier: number;
  /** Zero unless the game always starts with some, or the points can be negative. Entries start at 0 or above. */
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
  /** Worked out from the entries of every player, so it cannot be typed in. */
  computed?: boolean;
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
  /** Fills in some fields from what is on the table. */
  calculator?: SheetCalculator;
  /** The computed fields of every player, in order, from the values of every player. */
  shared?: (values: readonly number[][]) => number[][];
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

/** Scythe: points per star, territory and pair of resources, for each level of popularity. */
function scythePoints(popularity: number): readonly [number, number, number] {
  return popularity >= 13 ? [5, 4, 3] : popularity >= 7 ? [4, 3, 2] : [3, 2, 1];
}

/** Qwixx: the points for each number of crosses in a row. */
const QWIXX_ROW = Array.from({ length: 13 }, (_, crosses) => crosses * (crosses + 1) / 2);
const QWIXX_HINT = '1, 3, 6, 10, 15… for 1, 2, 3, 4, 5… crosses, with the lock';

/** Yahtzee: 35 points for 63 or more in the upper section. */
function yahtzeeBonus(values: readonly number[]): number {
  return values.slice(0, 6).reduce((sum, value) => sum + value, 0) >= 63 ? 35 : 0;
}

/** Joins tie-break values from the most to the least important, each below the size that follows it. */
function rankTies(first: number, ...rest: ReadonlyArray<readonly [value: number, size: number]>): number {
  return rest.reduce((rank, [value, size]) => rank * size + value, first);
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
    note: 'Enter the points for each landscape and animal category. Mountains with no mountain next to them score nothing.',
    calculator: HARMONIES_CALCULATOR,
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
  agricola: {
    name: 'Agricola', minPlayers: 1, maxPlayers: 4,
    rulesUrl: 'https://rulespal.com/agricola-revised-edition/rulebook',
    fields: [
      { label: 'Field tiles', max: 15, multiplier: 1, points: [-1, -1, 1, 2, 3, 4], hint: '0–1: −1, 2: 1, 3: 2, 4: 3, 5+: 4' },
      { label: 'Pastures', max: 15, multiplier: 1, points: [-1, 1, 2, 3, 4], hint: '0: −1, 1: 1, 2: 2, 3: 3, 4+: 4' },
      { label: 'Grain', max: 99, multiplier: 1, points: [-1, 1, 1, 1, 2, 2, 3, 3, 4], hint: '0: −1, 1–3: 1, 4–5: 2, 6–7: 3, 8+: 4' },
      { label: 'Vegetables', max: 99, multiplier: 1, points: [-1, 1, 2, 3, 4], hint: '0: −1, 1: 1, 2: 2, 3: 3, 4+: 4' },
      { label: 'Sheep', max: 99, multiplier: 1, points: [-1, 1, 1, 1, 2, 2, 3, 3, 4], hint: '0: −1, 1–3: 1, 4–5: 2, 6–7: 3, 8+: 4' },
      { label: 'Wild boar', max: 99, multiplier: 1, points: [-1, 1, 1, 2, 2, 3, 3, 4], hint: '0: −1, 1–2: 1, 3–4: 2, 5–6: 3, 7+: 4' },
      { label: 'Cattle', max: 99, multiplier: 1, points: [-1, 1, 2, 2, 3, 3, 4], hint: '0: −1, 1: 1, 2–3: 2, 4–5: 3, 6+: 4' },
      { label: 'Unused farmyard spaces', max: 15, multiplier: -1 },
      { label: 'Fenced stables', max: 4, multiplier: 1 },
      { label: 'Clay rooms', max: 15, multiplier: 1 },
      { label: 'Stone rooms', max: 15, multiplier: 2 },
      { label: 'Family members', min: 2, max: 5, multiplier: 3 },
      { label: 'Card points and bonuses', max: 99, multiplier: 1 },
      { label: 'Begging markers', max: 99, multiplier: -3 },
      { label: 'Building resources left', max: 99, multiplier: 0, tieOnly: true },
    ],
    note: 'Count grain and vegetables in your supply and on your fields. A house is all clay, all stone or all wood, which scores nothing. Tied scores are decided by building resources left.',
    valid: (values) => values[9] === 0 || values[10] === 0,
    tieBreak: (values) => values[14],
  },
  scythe: {
    name: 'Scythe', minPlayers: 1, maxPlayers: 5,
    rulesUrl: 'https://rules.dized.com/scythe/rule/scoring/category-scoring',
    fields: [
      { label: 'Popularity', max: 18, multiplier: 0, hint: 'Sets the points per star, territory and pair of resources: 0–6, 7–12 or 13–18' },
      { label: 'Stars placed', max: 6, multiplier: 1, hint: '× 3, 4 or 5' },
      { label: 'Territories controlled', max: 99, multiplier: 1, hint: '× 2, 3 or 4. The Factory counts as 3.' },
      { label: 'Resources controlled', max: 999, multiplier: 1, hint: '× 1, 2 or 3 per pair' },
      { label: 'Structure bonus', max: 99, multiplier: 1 },
      { label: 'Coins before final scoring', max: 999, multiplier: 1 },
      { label: 'Workers, mechs and character on the board', max: 13, multiplier: 0, tieOnly: true },
      { label: 'Power', max: 16, multiplier: 0, tieOnly: true },
    ],
    note: 'Tied scores are decided by units on the board, then by power, popularity, resources, territories and stars. Solo scores do not include the Automa.',
    total: (values) => {
      const [star, territory, pair] = scythePoints(values[0]);
      return values[1] * star + values[2] * territory + Math.floor(values[3] / 2) * pair + values[4] + values[5];
    },
    tieBreak: (values) => [values[7], values[0], values[3], values[2], values[1]]
      .reduce((rank, value, index) => rank * [100, 100, 1000, 100, 10][index] + value, values[6]),
  },
  cascadia: {
    name: 'Cascadia', minPlayers: 1, maxPlayers: 4,
    rulesUrl: 'https://officialgamerules.org/game-rules/cascadia/',
    fields: [
      { label: 'Bear points', max: 99, multiplier: 1 },
      { label: 'Elk points', max: 99, multiplier: 1 },
      { label: 'Salmon points', max: 99, multiplier: 1 },
      { label: 'Hawk points', max: 99, multiplier: 1 },
      { label: 'Fox points', max: 199, multiplier: 1 },
      { label: 'Largest mountain habitat', max: 99, multiplier: 1 },
      { label: 'Largest forest habitat', max: 99, multiplier: 1 },
      { label: 'Largest prairie habitat', max: 99, multiplier: 1 },
      { label: 'Largest wetland habitat', max: 99, multiplier: 1 },
      { label: 'Largest river habitat', max: 99, multiplier: 1 },
      { label: 'Largest habitat bonuses', max: 15, multiplier: 1, computed: true, hint: 'Calculated from everyone’s habitats.' },
      { label: 'Nature tokens left', max: 99, multiplier: 1 },
    ],
    note: 'Count the tiles of each largest habitat. Tied scores are decided by nature tokens left.',
    calculator: CASCADIA_CALCULATOR,
    shared: (values) => {
      const bonuses = [5, 6, 7, 8, 9].map((habitat) => habitatBonus(values.map((entry) => entry[habitat])));
      return values.map((_, player) => [bonuses.reduce((sum, bonus) => sum + bonus[player], 0)]);
    },
    tieBreak: (values) => values[11],
  },
  'sushi-go': {
    name: 'Sushi Go!', minPlayers: 2, maxPlayers: 5,
    rulesUrl: 'https://officialgamerules.org/game-rules/sushi-go/',
    fields: [
      { label: 'Round 1 points', max: 199, multiplier: 1 },
      { label: 'Round 2 points', max: 199, multiplier: 1 },
      { label: 'Round 3 points', max: 199, multiplier: 1 },
      { label: 'Puddings', max: 10, multiplier: 0, hint: 'Count them after round 3.' },
      { label: 'Pudding points', min: -6, max: 6, multiplier: 1, computed: true, hint: 'Most: 6, fewest: −6' },
    ],
    note: 'Enter each player’s points for the round, without puddings, or set Scoring to count their cards instead. Tied players share the maki and pudding points, without the remainder. With two players, nobody loses pudding points. Tied scores are decided by puddings.',
    calculator: SUSHI_GO_CALCULATOR,
    shared: (values) => puddingPoints(values.map((entry) => entry[3])).map((points) => [points]),
    tieBreak: (values) => values[3],
  },
  'sushi-go-party': {
    name: 'Sushi Go Party!', minPlayers: 2, maxPlayers: 8,
    rulesUrl: 'https://officialgamerules.org/game-rules/sushi-go-party-rules/',
    fields: [
      // The fewest temaki lose 4 points and a single eel 3.
      ...['Round 1 points', 'Round 2 points', 'Round 3 points'].map((label) => ({ label, min: -7, max: 199, multiplier: 1 })),
      // Three missing fruits at worst, and 12 points for each 4 of the 15 green tea ice creams at best.
      { label: 'Dessert points', min: -6, max: 36, multiplier: 1, hint: 'Pudding, green tea ice cream or fruit' },
      { label: 'Dessert cards', max: 15, multiplier: 0, tieOnly: true },
    ],
    note: 'Enter each player’s points for the round, then the dessert points after round 3. A round can be negative with eel or temaki. Tied scores are decided by the most dessert cards.',
    tieBreak: (values) => values[4],
  },
  'fantasy-realms': {
    name: 'Fantasy Realms', minPlayers: 2, maxPlayers: 6,
    rulesUrl: 'https://rulespal.com/fantasy-realms/rulebook',
    fields: [
      { label: 'Base strength', max: 999, multiplier: 1 },
      { label: 'Bonus points', max: 999, multiplier: 1 },
      { label: 'Penalty points', max: 999, multiplier: -1 },
    ],
    note: 'For the base game, without the Cursed Hoard expansion. Tap the cards in each hand, then choose what your wild cards and Book of Changes do. Tied players share the victory.',
    calculator: FANTASY_REALMS_CALCULATOR,
    tieBreak: () => 0,
  },
  splendor: {
    name: 'Splendor', minPlayers: 2, maxPlayers: 4,
    rulesUrl: 'https://rulespal.com/splendor/rulebook',
    fields: [
      { label: 'Development card points', max: 99, multiplier: 1 },
      { label: 'Nobles', max: 5, multiplier: 3 },
      { label: 'Development cards purchased', max: 90, multiplier: 0, tieOnly: true },
    ],
    note: 'Once a player has 15 points, finish the round. Tied scores are decided by the fewest development cards.',
    tieBreak: (values) => 90 - values[2],
    target: 15,
  },
  'splendor-duel': {
    name: 'Splendor Duel', minPlayers: 2, maxPlayers: 2,
    rulesUrl: 'https://rulespal.com/splendor-duel/rulebook',
    fields: [
      { label: 'Prestige points', max: 99, multiplier: 1, hint: '20 or more win.' },
      { label: 'Crowns', max: 99, multiplier: 0, hint: '10 or more win.' },
      { label: 'Most points in one color', max: 99, multiplier: 0, hint: '10 or more win.' },
    ],
    note: 'The first player with 20 prestige points, 10 crowns or 10 points on cards of one color wins, so the winner can have fewer points.',
    valid: (values) => values[2] <= values[0],
    tieBreak: (values) => Number(values[0] >= 20 || values[1] >= 10 || values[2] >= 10),
    suddenVictory: true,
  },
  kingdomino: {
    name: 'Kingdomino', minPlayers: 2, maxPlayers: 4,
    rulesUrl: 'https://rulespal.com/kingdomino/rulebook',
    fields: [
      { label: 'Wheat field points', max: 999, multiplier: 1 },
      { label: 'Forest points', max: 999, multiplier: 1 },
      { label: 'Lake points', max: 999, multiplier: 1 },
      { label: 'Grassland points', max: 999, multiplier: 1 },
      { label: 'Swamp points', max: 999, multiplier: 1 },
      { label: 'Mine points', max: 999, multiplier: 1 },
      { label: 'Middle Kingdom and Harmony', max: 15, multiplier: 1, hint: 'If you play with them: 10 and 5' },
      { label: 'Squares in the largest property', max: 48, multiplier: 0, tieOnly: true },
      { label: 'Crowns in the kingdom', max: 99, multiplier: 0, tieOnly: true },
    ],
    note: 'Each property scores its squares multiplied by its crowns. Tied scores are decided by the largest property, with or without crowns, then by crowns.',
    valid: (values) => [0, 5, 10, 15].includes(values[6]),
    calculator: KINGDOMINO_CALCULATOR,
    tieBreak: (values) => values[7] * 100 + values[8],
  },
  qwixx: {
    name: 'Qwixx', minPlayers: 2, maxPlayers: 5,
    rulesUrl: 'https://rulespal.com/qwixx/rulebook',
    fields: [
      ...['Red crosses', 'Yellow crosses', 'Green crosses', 'Blue crosses'].map((label) => ({
        label, max: 12, multiplier: 1, points: QWIXX_ROW, hint: QWIXX_HINT })),
      { label: 'Misthrows', max: 4, multiplier: -5 },
    ],
    note: 'Count the lock as a cross if you closed the row. Tied players share the victory.',
    tieBreak: () => 0,
  },
  yahtzee: {
    name: 'Yahtzee', minPlayers: 1, maxPlayers: 6,
    rulesUrl: 'https://rulespal.com/yahtzee/rulebook',
    fields: [
      ...['Ones', 'Twos', 'Threes', 'Fours', 'Fives', 'Sixes'].map((label, index) => ({
        label, max: 5 * (index + 1), multiplier: 1, hint: 'Total of these dice' })),
      { label: 'Upper section bonus', max: 35, multiplier: 1, computed: true, hint: '35 with 63 or more' },
      { label: 'Three of a kind', max: 30, multiplier: 1, hint: 'Total of all dice' },
      { label: 'Four of a kind', max: 30, multiplier: 1, hint: 'Total of all dice' },
      { label: 'Full house', max: 1, multiplier: 25, shared: true },
      { label: 'Small straight', max: 1, multiplier: 30, shared: true },
      { label: 'Large straight', max: 1, multiplier: 40, shared: true },
      { label: 'Yahtzee', max: 1, multiplier: 50, shared: true },
      { label: 'Extra Yahtzees', max: 12, multiplier: 100 },
      { label: 'Chance', max: 30, multiplier: 1, hint: 'Total of all dice' },
    ],
    note: 'Leave a crossed-out box at 0. Extra Yahtzees only score if your Yahtzee box is worth 50. Tied players share the victory.',
    valid: (values) => values.slice(0, 6).every((value, index) => value % (index + 1) === 0)
      && [7, 8, 14].every((index) => values[index] === 0 || values[index] >= 5) && (values[13] === 0 || values[12] === 1),
    shared: (values) => values.map((entry) => [yahtzeeBonus(entry)]),
    tieBreak: () => 0,
  },
  patchwork: {
    name: 'Patchwork', minPlayers: 2, maxPlayers: 2,
    rulesUrl: 'https://rulespal.com/patchwork/rulebook',
    fields: [
      { label: 'Buttons left', max: 999, multiplier: 1 },
      { label: 'Special 7×7 tile', max: 1, multiplier: 7, unique: true },
      { label: 'Empty spaces on the quilt', max: 81, multiplier: -2 },
      { label: 'Finished first', max: 1, multiplier: 0, unique: true, tieOnly: true },
    ],
    note: 'Totals can be negative. Tied scores are decided by who reached the last space of the time board first.',
    tieBreak: (values) => values[3],
  },
  'forest-shuffle': {
    name: 'Forest Shuffle', minPlayers: 2, maxPlayers: 5,
    rulesUrl: 'https://rulespal.com/forest-shuffle/appendix',
    fields: [
      { label: 'Trees', max: 999, multiplier: 1 },
      { label: 'Above the trees', max: 999, multiplier: 1 },
      { label: 'Below the trees', max: 999, multiplier: 1 },
      { label: 'Beside the trees', max: 999, multiplier: 1 },
      { label: 'Cards in the cave', max: 199, multiplier: 1 },
    ],
    note: 'For the base game, without expansions. Mushrooms, Moles, Brown Bears and Raccoons score nothing themselves. The symbols are printed on the cards. Tied players share the victory.',
    calculator: FOREST_SHUFFLE_CALCULATOR,
    tieBreak: () => 0,
  },
  calico: {
    name: 'Calico', minPlayers: 1, maxPlayers: 4,
    rulesUrl: 'https://rulespal.com/calico/rulebook',
    fields: [
      { label: 'Design goal points', max: 99, multiplier: 1 },
      { label: 'Cats worth 3 points', max: 22, multiplier: 3 },
      { label: 'Cats worth 5 points', max: 22, multiplier: 5 },
      { label: 'Cats worth 7 points', max: 22, multiplier: 7 },
      { label: 'Cats worth 9 points', max: 22, multiplier: 9 },
      { label: 'Cats worth 11 points', max: 22, multiplier: 11 },
      { label: 'Buttons', max: 22, multiplier: 3, hint: '× 3, with the rainbow button' },
    ],
    note: 'Each design goal tile scores its higher value if you completed it with colors and patterns. Tied scores are decided by the most cats, then by the most buttons.',
    tieBreak: (values) => values.slice(1, 6).reduce((sum, value) => sum + value, 0) * 100 + values[6],
  },
  'point-salad': {
    name: 'Point Salad', minPlayers: 2, maxPlayers: 6,
    rulesUrl: 'https://rulespal.com/point-salad/rulebook',
    fields: [
      { label: 'Points per vegetable', min: -199, max: 999, multiplier: 1, hint: 'Can be negative.' },
      { label: 'Vegetable set points', max: 999, multiplier: 1 },
      { label: 'Other point cards', max: 999, multiplier: 1, hint: 'Most, fewest, even, odd and others' },
      { label: 'Place in turn order', min: 1, max: 6, multiplier: 0, tieOnly: true, hint: '1 for the first player' },
    ],
    note: 'Every point card uses all of your vegetables. Tied scores are decided by who played later in turn order.',
    tieBreak: (values) => values[3],
  },
  faraway: {
    name: 'Faraway', minPlayers: 2, maxPlayers: 6,
    rulesUrl: 'https://rulespal.com/faraway/rulebook',
    fields: [
      ...['Region 8, played last', 'Region 7', 'Region 6', 'Region 5', 'Region 4', 'Region 3', 'Region 2', 'Region 1, played first']
        .map((label) => ({ label, max: 99, multiplier: 1 })),
      { label: 'Sanctuary points', max: 999, multiplier: 1 },
      { label: 'Lowest exploration duration', max: 99, multiplier: 0, tieOnly: true },
    ],
    note: 'Turn your regions face down, then reveal and score them from the last one played to the first. Each one counts the regions revealed so far and all of your sanctuaries. Tied scores are decided by the lowest exploration duration.',
    tieBreak: (values) => 99 - values[9],
  },
  'great-western-trail': {
    name: 'Great Western Trail', minPlayers: 2, maxPlayers: 4,
    rulesUrl: 'https://rulespal.com/great-western-trail/rulebook',
    fields: [
      { label: 'Dollars left', max: 999, multiplier: 1, hint: '1 point per 5 dollars' },
      { label: 'Private building points', max: 99, multiplier: 1 },
      { label: 'City points', min: -99, max: 99, multiplier: 1, hint: 'Can be negative.' },
      { label: 'Train station points', max: 99, multiplier: 1 },
      { label: 'Hazard tile points', max: 99, multiplier: 1 },
      { label: 'Cattle card points', max: 199, multiplier: 1 },
      { label: 'Objective card points', min: -99, max: 99, multiplier: 1, hint: 'Can be negative.' },
      { label: 'Station master points', max: 99, multiplier: 1 },
      { label: 'Workers on the 5th and 6th spaces', max: 6, multiplier: 4 },
      { label: 'Cleared the 3-point disc space', max: 1, multiplier: 3, shared: true },
      { label: 'Job market token', max: 1, multiplier: 2, unique: true },
    ],
    note: 'Follows the 11 categories of the score pad. Objective cards you did not fulfill lose their negative points. Tied players share the victory.',
    total: (values) => Math.floor(values[0] / 5) + values.slice(1, 8).reduce((sum, value) => sum + value, 0) + 4 * values[8] + 3 * values[9] + 2 * values[10],
    tieBreak: () => 0,
  },
  'lost-ruins-of-arnak': {
    name: 'Lost Ruins of Arnak', minPlayers: 1, maxPlayers: 4,
    rulesUrl: 'https://rulespal.com/lost-ruins-of-arnak/rulebook',
    fields: [
      { label: 'Research points', max: 99, multiplier: 1 },
      { label: 'Temple tile points', max: 199, multiplier: 1 },
      { label: 'Idols', max: 99, multiplier: 3 },
      { label: 'Empty idol slot points', max: 99, multiplier: 1 },
      { label: 'Guardians overcome', max: 99, multiplier: 5 },
      { label: 'Item and artifact points', max: 199, multiplier: 1 },
      { label: 'Fear cards', max: 99, multiplier: -1 },
      { label: 'Fear tiles', max: 99, multiplier: -2 },
      { label: 'Arrival at the Lost Temple', max: 4, multiplier: 0, tieOnly: true, hint: '1 for the first player, 0 if not reached' },
    ],
    note: 'Research points include both tokens. Tied scores are decided by who reached the Lost Temple first, then by research points. Solo scores do not include the rival.',
    tieBreak: (values) => (values[8] ? 5 - values[8] : 0) * 1000 + values[0],
  },
  'brass-birmingham': {
    name: 'Brass: Birmingham', minPlayers: 2, maxPlayers: 4,
    rulesUrl: 'https://rulespal.com/brass-birmingham/rulebook',
    fields: [
      { label: 'Canal Era links', max: 999, multiplier: 1 },
      { label: 'Canal Era industries', max: 999, multiplier: 1 },
      { label: 'Rail Era links', max: 999, multiplier: 1 },
      { label: 'Rail Era industries', max: 999, multiplier: 1 },
      { label: 'Other points', min: -99, max: 99, multiplier: 1, hint: 'Merchant bonuses, minus points lost' },
      { label: 'Income level', min: -10, max: 30, multiplier: 0, tieOnly: true },
      { label: 'Money left', max: 999, multiplier: 0, tieOnly: true },
    ],
    note: 'Enter the points of each era, or only the final total in one line. Tied scores are decided by the highest income level, then by money left.',
    tieBreak: (values) => rankTies(values[5] + 10, [values[6], 1000]),
  },
  viticulture: {
    name: 'Viticulture', minPlayers: 1, maxPlayers: 6,
    rulesUrl: 'https://rulespal.com/viticulture/rulebook',
    fields: [
      { label: 'Victory points', min: -5, max: 99, multiplier: 1 },
      { label: 'Lira left', max: 999, multiplier: 0, tieOnly: true },
      { label: 'Total value of wine in the cellar', max: 999, multiplier: 0, tieOnly: true },
      { label: 'Total value of grapes on the crush pad', max: 999, multiplier: 0, tieOnly: true },
    ],
    note: 'The game ends after the year in which a player reaches 20 points. Tied scores are decided by lira, then by the value of wine and of grapes. Solo scores do not include the Automa.',
    tieBreak: (values) => rankTies(values[1], [values[2], 1000], [values[3], 1000]),
  },
  earth: {
    name: 'Earth', minPlayers: 1, maxPlayers: 5,
    rulesUrl: 'https://rulespal.com/earth/rulebook',
    fields: [
      { label: 'Island, climate and tableau points', max: 999, multiplier: 1 },
      { label: 'Event points', min: -99, max: 99, multiplier: 1, hint: 'Can be negative.' },
      { label: 'Cards in the compost', max: 199, multiplier: 1 },
      { label: 'Sprouts', max: 199, multiplier: 1 },
      { label: 'Trunk and canopy points', max: 199, multiplier: 1 },
      { label: 'Terrain points', max: 199, multiplier: 1 },
      { label: 'Ecosystem points', max: 199, multiplier: 1 },
      { label: 'Fauna points', max: 99, multiplier: 1, hint: 'Include 7 points for the first finished tableau.' },
      { label: 'Soil left', max: 999, multiplier: 0, tieOnly: true },
      { label: 'Cards in hand', max: 99, multiplier: 0, tieOnly: true },
      { label: 'Growth on the tableau', max: 199, multiplier: 0, tieOnly: true },
    ],
    note: 'Tied scores are decided by soil, then by cards in hand, growth, sprouts and compost. Solo scores do not include Gaia.',
    tieBreak: (values) => rankTies(values[8], [values[9], 100], [values[10], 1000], [values[3], 1000], [values[2], 1000]),
  },
  seti: {
    name: 'SETI', minPlayers: 1, maxPlayers: 4,
    rulesUrl: 'https://rulespal.com/seti/rulebook',
    fields: [
      { label: 'Score track before final scoring', max: 999, multiplier: 1 },
      { label: 'End-of-game card points', max: 199, multiplier: 1 },
      { label: 'Gold scoring tile points', max: 199, multiplier: 1 },
      { label: 'Alien species points', max: 199, multiplier: 1 },
    ],
    note: 'Enter the score track after the fifth round. Tied players share the victory. Solo scores do not include the rival.',
    tieBreak: () => 0,
  },
};

/** What a field holds before anything is entered. */
export function startingValue({ computed, min }: ScoreSheetField): number {
  return computed ? 0 : Math.max(0, min ?? 0);
}

export interface ScoreSheetScore {
  values: number[];
  tieBreak: number;
  outcome?: ClankOutcome;
  /** What the calculator of the sheet worked out the values from. */
  inputs?: number[];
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

/** Works out the values that come from the calculator or from every player, and the tie-breaks they change. */
export function completeScores(slug: ScoreSheetSlug, scores: readonly ScoreSheetScore[]): ScoreSheetScore[] {
  const { fields, calculator, shared, tieBreak } = SCORE_SHEETS[slug];
  if (!calculator && !shared) return [...scores];
  const values = scores.map((score) => [...score.values]);
  const inputs = scores.flatMap((score) => score.inputs ? [score.inputs] : []);
  if (calculator && inputs.length === scores.length) {
    calculator.points(inputs).forEach((points, player) =>
      calculator.fields.forEach((field, index) => { values[player][field] = points[index]; }));
  }
  const computed = fields.flatMap((field, index) => field.computed ? [index] : []);
  shared?.(values).forEach((points, player) => computed.forEach((field, index) => { values[player][field] = points[index]; }));
  return scores.map((score, player) => ({
    ...score, values: values[player], tieBreak: tieBreak ? tieBreak(values[player]) : score.tieBreak,
  }));
}

/** Whether the scores agree with each other and with what they were worked out from. */
function consistentScores(slug: ScoreSheetSlug, scores: readonly ScoreSheetScore[]): boolean {
  const { calculator, shared } = SCORE_SHEETS[slug];
  const inputs = scores.flatMap((score) => score.inputs ? [score.inputs] : []);
  if (inputs.length ? !calculator || inputs.length !== scores.length || !calculator.valid(inputs) : calculator && !calculator.optional) return false;
  if (!inputs.length && !shared) return true;
  return completeScores(slug, scores).every(({ values, tieBreak }, player) => tieBreak === scores[player].tieBreak
    && values.every((value, index) => value === scores[player].values[index]));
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
  if (!consistentScores(slug, scores)) return { key: 'Correct the invalid score fields.', count: 1 };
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
