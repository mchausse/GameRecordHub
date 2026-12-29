/**
 * Works out some fields of a score sheet from what is on the table instead of from points already
 * added up. Every player's inputs are one flat list of numbers, saved with their score.
 */
export interface SheetCalculator {
  /** Players can also enter the points themselves, as they do unless they turn the calculator on. */
  optional?: boolean;
  /** Names the option that turns the calculator on, when it does not count what is on a board. */
  optionLabel?: string;
  /** The first inputs: indexes into these options, the same for every player. */
  choices: readonly CalculatorChoice[];
  /** The fields of the sheet that the calculator fills in, one per group of rows. */
  fields: readonly number[];
  size: number;
  /** Shows the groups one at a time. */
  tabs?: boolean;
  /** Names the tabs after their fields instead of numbered rounds. */
  namedTabs?: boolean;
  /** The rows of each field for the current choices. Empty when the game has its own page. */
  groups: (inputs: readonly number[]) => CalculatorRow[][];
  /** The points of every player for each of the fields. They can depend on the other players. */
  points: (inputs: ReadonlyArray<readonly number[]>) => number[][];
  valid: (inputs: ReadonlyArray<readonly number[]>) => boolean;
}

export interface CalculatorChoice {
  label: string;
  options: readonly string[];
  visible?: (inputs: readonly number[]) => boolean;
}

export interface CalculatorRow {
  /** Position in the inputs. */
  index: number;
  label: string;
  /** Replaces {{count}} in the label. */
  count: number;
  max: number;
  hint: string;
}

interface Row {
  label: string;
  count?: number;
  max?: number;
  /** Points for each one, or for each complete set of `per`. */
  points?: number;
  per?: number;
  /** Points for each value when they are not proportional. Higher values earn the last entry. */
  table?: readonly number[];
  hint?: string;
}

function rowPoints({ points = 0, per = 1, table }: Row, value: number): number {
  return table ? table[Math.min(value, table.length - 1)] : Math.floor(value / per) * points;
}

function rowHint({ points, per, table, hint }: Row): string {
  if (hint !== undefined) return hint;
  if (table) return table.flatMap((score, value) => value && score ? [`${value}${value === table.length - 1 ? '+' : ''}: ${score}`] : []).join(', ');
  return per ? `${per}: ${points}` : `× ${points}`;
}

/** What a player entered in any group. */
type GroupInputs = (player: number, group: number) => readonly number[];

interface GroupedOptions {
  optional?: boolean;
  optionLabel?: string;
  tabs?: boolean;
  namedTabs?: boolean;
  choices?: readonly CalculatorChoice[];
  fields: readonly number[];
  /** Inputs kept for each group, so that they stay in place when the choices change. */
  slots: number;
  rows: (group: number, choices: readonly number[]) => readonly Row[];
  /** Points that do not come from a single row. */
  extra?: (group: number, player: number, values: number[][], choices: readonly number[], inputsOf: GroupInputs) => number;
}

function grouped({ choices = [], fields, slots, rows, extra, ...options }: GroupedOptions): SheetCalculator {
  const start = (group: number) => choices.length + group * slots;
  const size = start(fields.length);
  const groups = (inputs: readonly number[]) => fields.map((_, group) =>
    rows(group, inputs).map((row, slot): CalculatorRow => ({
      index: start(group) + slot, label: row.label, count: row.count ?? 0, max: row.max ?? 23, hint: rowHint(row),
    })));
  return {
    ...options, choices, fields, size, groups,
    points: (inputs) => inputs.map((entry, player) => fields.map((_, group) => {
      const values = inputs.map((other) => other.slice(start(group), start(group + 1)));
      return rows(group, entry).reduce((sum, row, slot) => sum + rowPoints(row, values[player][slot]), 0)
        + (extra?.(group, player, values, entry, (other, from) => inputs[other].slice(start(from), start(from + 1))) ?? 0);
    })),
    valid: (inputs) => inputs.every((entry) => {
      const maximums = new Map(groups(entry).flat().map(({ index, max }) => [index, max]));
      return entry.length === size && entry.every((value, index) => {
        const choice = choices[index];
        const max = choice ? (choice.visible?.(entry) ?? true ? choice.options.length - 1 : 0) : maximums.get(index) ?? 0;
        return Number.isInteger(value) && value >= 0 && value <= max
          && (index >= choices.length || value === inputs[0][index]);
      });
    }),
  };
}

const HEIGHTS = [1, 3, 7];
/** The longest river of the first board side: 15 points for 6 tokens, then 4 for each other one. */
const RIVER = Array.from({ length: 24 }, (_, length) => length > 6 ? 15 + 4 * (length - 6) : [0, 0, 2, 5, 8, 11, 15][length]);

export const HARMONIES_CALCULATOR = grouped({
  optional: true, fields: [0, 1, 2, 3, 4], slots: 3,
  choices: [{ label: 'Board side', options: ['Side A: river', 'Side B: islands'] }],
  rows: (group, [side]) => [
    HEIGHTS.map((points, index): Row => ({ label: 'Mountains {{count}} high', count: index + 1, points })),
    HEIGHTS.map((points, index): Row => ({ label: 'Trees {{count}} high', count: index + 1, points })),
    [{ label: 'Groups of 2 or more field tokens', points: 5, max: 11 }],
    [{ label: 'Buildings next to 3 or more colors', points: 5 }],
    [side === 0 ? { label: 'Tokens in the longest river', table: RIVER, hint: '2: 2, 3: 5, 4: 8, 5: 11, 6: 15, 7+: + 4' }
      : { label: 'Islands separated by water', points: 5 }],
  ][group],
});

const sizes = (label: string, points: readonly number[], first = 1, last?: string): Row[] => points.map((score, index) => ({
  label: last && index === points.length - 1 ? last : label, count: index + first, points: score,
}));
const GROUPS = 'Groups of {{count}}';
const GROUPS_OR_MORE = 'Groups of {{count}} or more';
const RUNS = 'Runs of {{count}}';
const RUNS_OR_MORE = 'Runs of {{count}} or more';

/** Cascadia: how cards A to D of each animal score. */
const WILDLIFE_CARDS: ReadonlyArray<ReadonlyArray<readonly Row[]>> = [
  [ // Bears
    [{ label: 'Pairs of bears', table: [0, 4, 11, 19, 27], max: 11 }],
    [{ label: GROUPS, count: 3, points: 10 }],
    sizes(GROUPS, [2, 5, 8]),
    sizes(GROUPS, [5, 8, 13], 2),
  ],
  [ // Elk
    sizes('Lines of {{count}}', [2, 5, 9, 13]),
    sizes('Card shapes of {{count}}', [2, 5, 9, 13]),
    sizes(GROUPS, [2, 4, 7, 10, 14, 18, 23, 28], 1, GROUPS_OR_MORE),
    sizes('Rings of {{count}}', [2, 5, 8, 12, 16, 21]),
  ],
  [ // Salmon
    sizes(RUNS, [2, 5, 8, 12, 16, 20, 25], 1, RUNS_OR_MORE),
    sizes(RUNS, [2, 4, 9, 11, 17], 1, RUNS_OR_MORE),
    sizes(RUNS, [10, 12, 15], 3, RUNS_OR_MORE),
    [{ label: 'Salmon in runs', points: 1 }, { label: 'Other animals next to each run', points: 1, max: 99 }],
  ],
  [ // Hawks
    [{ label: 'Hawks with no hawk next to them', table: [0, 2, 5, 8, 11, 14, 18, 22, 26] }],
    [{ label: 'Such hawks that also see another hawk', table: [0, 0, 5, 9, 12, 16, 20, 24, 28] }],
    [{ label: 'Lines of sight between hawks', points: 3, max: 99 }],
    sizes('Pairs with {{count}} different animals between', [4, 7, 9], 1, 'Pairs with {{count}} or more different animals between'),
  ],
  [ // Foxes
    sizes('Foxes next to {{count}} different animals', [1, 2, 3, 4, 5]),
    sizes('Foxes next to {{count}} different pairs', [3, 5, 7]),
    [{ label: 'Most common other animal next to each fox', points: 1, max: 99, hint: 'Add up the foxes.' }],
    sizes('Fox pairs next to {{count}} different pairs', [5, 7, 9, 11]),
  ],
];
const FAMILY = sizes(GROUPS, [2, 5, 9], 1, GROUPS_OR_MORE);
const INTERMEDIATE = sizes(GROUPS, [5, 8, 12], 2, GROUPS_OR_MORE);
const CARDS = ['A', 'B', 'C', 'D'];
const usesCards = ([variant]: readonly number[]) => variant === 0;

export const CASCADIA_CALCULATOR = grouped({
  optional: true, fields: [0, 1, 2, 3, 4], slots: 8,
  choices: [
    { label: 'Wildlife scoring', options: ['Wildlife cards', 'Family variant', 'Intermediate variant'] },
    ...['Bear card', 'Elk card', 'Salmon card', 'Hawk card', 'Fox card'].map((label) => ({ label, options: CARDS, visible: usesCards })),
  ],
  rows: (group, [variant, ...cards]) => variant === 1 ? FAMILY : variant === 2 ? INTERMEDIATE : WILDLIFE_CARDS[group][cards[group]],
  // Bear card C: 3 more points with a group of each size.
  extra: (group, player, values, choices) => group === 0 && usesCards(choices) && choices[1] === 2
    && values[player].slice(0, 3).every((count) => count > 0) ? 3 : 0,
});

/** Shares points between the tied players, without the remainder. */
function share(points: number, count: number): number {
  return Math.trunc(points / count);
}

/** Sushi Go!: 6 points for the most maki rolls and 3 for the second most, unless several players share first place. */
export function makiPoints(rolls: readonly number[]): number[] {
  const most = Math.max(...rolls);
  const first = rolls.filter((count) => count === most).length;
  const second = Math.max(...rolls.filter((count) => count < most), 0);
  const seconds = rolls.filter((count) => count === second).length;
  return rolls.map((count) => count === 0 ? 0 : count === most ? share(6, first)
    : count === second && first === 1 ? share(3, seconds) : 0);
}

/** Sushi Go!: 6 points for the most puddings and −6 for the fewest, except with two players. */
export function puddingPoints(puddings: readonly number[]): number[] {
  const most = Math.max(...puddings);
  const fewest = Math.min(...puddings);
  const tied = (value: number) => puddings.filter((count) => count === value).length;
  if (most === fewest) return puddings.map(() => 0);
  return puddings.map((count) => count === most ? share(6, tied(most))
    : count === fewest && puddings.length > 2 ? share(-6, tied(fewest)) : 0);
}

const SUSHI_ROWS: readonly Row[] = [
  { label: 'Maki roll icons', max: 30, hint: 'Most: 6, second: 3' },
  { label: 'Tempura', max: 10, per: 2, points: 5 },
  { label: 'Sashimi', max: 10, per: 3, points: 10 },
  { label: 'Dumplings', max: 10, table: [0, 1, 3, 6, 10, 15] },
  { label: 'Egg nigiri', max: 10, points: 1 },
  { label: 'Salmon nigiri', max: 10, points: 2 },
  { label: 'Squid nigiri', max: 10, points: 3 },
  { label: 'Egg nigiri on wasabi', max: 6, points: 3 },
  { label: 'Salmon nigiri on wasabi', max: 6, points: 6 },
  { label: 'Squid nigiri on wasabi', max: 6, points: 9 },
];

export const SUSHI_GO_CALCULATOR = grouped({
  optional: true, optionLabel: 'Calculate from the cards', tabs: true, fields: [0, 1, 2], slots: SUSHI_ROWS.length,
  rows: () => SUSHI_ROWS,
  extra: (_, player, values) => makiPoints(values.map(([rolls]) => rolls))[player],
});

/** Cascadia: points for the largest habitats, one habitat at a time. */
export function habitatBonus(corridors: readonly number[]): number[] {
  if (corridors.length === 1) return [corridors[0] >= 7 ? 2 : 0];
  const most = Math.max(...corridors);
  const first = corridors.filter((size) => size === most).length;
  if (corridors.length === 2) return corridors.map((size) => size !== most ? 0 : first === 1 ? 2 : 1);
  const second = Math.max(...corridors.filter((size) => size < most), 0);
  const seconds = corridors.filter((size) => size === second).length;
  return corridors.map((size) => size === most ? [3, 2, 1, 1][first - 1]
    : size === second && size > 0 && first === 1 && seconds === 1 ? 1 : 0);
}

/** Kingdomino: three properties for each type of land, each worth its squares times its crowns. */
const PROPERTY_ROWS: readonly Row[] = [1, 2, 3].flatMap((count): Row[] => [
  { label: 'Property {{count}}: squares', count, max: 48, hint: '× crowns' },
  { label: 'Property {{count}}: crowns', count, max: 39, hint: '× squares' },
]);

export const KINGDOMINO_CALCULATOR = grouped({
  optional: true, fields: [0, 1, 2, 3, 4, 5], slots: PROPERTY_ROWS.length,
  rows: () => PROPERTY_ROWS,
  extra: (group, player, values) => [0, 2, 4].reduce((sum, row) => sum + values[player][row] * values[player][row + 1], 0),
});

/** Forest Shuffle: every card that scores, and the symbols that others count. Cards without points are left out. */
const FOREST_ROWS: ReadonlyArray<readonly Row[]> = [
  [ // Trees
    { label: 'Linden Trees', max: 9, hint: '× 1, or × 3 with the most' },
    { label: 'Oaks', max: 7, hint: '× 10 with all 8 tree species' },
    { label: 'Silver Firs', max: 6, hint: '2 per card around them' },
    { label: 'Birches', max: 10, points: 1 },
    { label: 'Beeches', max: 10, hint: '× 5 with 4 or more' },
    { label: 'Sycamores', max: 6, hint: '1 per tree each' },
    { label: 'Douglas Firs', max: 7, points: 5 },
    { label: 'Horse Chestnuts', max: 11, hint: 'Squared, up to 49' },
    { label: 'Tree saplings', max: 99, hint: 'Count as trees.' },
    { label: 'Cards around your Silver Firs', max: 99, points: 2 },
    { label: 'Violet Carpenter Bees on Linden Trees', max: 4, hint: 'Count as 1 more tree.' },
    { label: 'Violet Carpenter Bees on Beeches', max: 4, hint: 'Count as 1 more tree.' },
    { label: 'Violet Carpenter Bees on Horse Chestnuts', max: 4, hint: 'Count as 1 more tree.' },
    { label: 'Violet Carpenter Bees on other trees', max: 4, hint: 'Count as 1 more tree.' },
  ],
  [ // Above the trees
    { label: 'Chaffinches on a Beech', max: 4, points: 5 },
    { label: 'Red Squirrels on an Oak', max: 4, points: 5 },
    { label: 'Eurasian Jays', max: 4, points: 3 },
    { label: 'Tawny Owls', max: 4, points: 5 },
    { label: 'Bullfinches', max: 4, hint: '2 per insect symbol each' },
    { label: 'Goshawks', max: 4, hint: '3 per bird symbol each' },
    { label: 'Great Spotted Woodpeckers', max: 4, hint: '× 10 with the most trees' },
    ...['Camberwell Beauties', 'Large Tortoiseshells', 'Peacock Butterflies', 'Purple Emperors', 'Silver-Washed Fritillaries']
      .map((label): Row => ({ label, max: 4, hint: 'Sets of 2, 3, 4 or 5: 3, 6, 12 or 20' })),
    { label: 'Bird symbols', max: 99, hint: 'For Goshawks' },
    { label: 'Insect symbols', max: 99, hint: 'For Bullfinches' },
  ],
  [ // Below the trees
    { label: 'Common Toads sharing a spot', max: 6, points: 5 },
    { label: 'Fireflies', max: 4, table: [0, 0, 10, 15, 20] },
    { label: 'Fire Salamanders', max: 3, table: [0, 5, 15, 25] },
    { label: 'Pond Turtles', max: 2, points: 5 },
    { label: 'Mosses', max: 3, hint: '× 10 with 10 or more trees' },
    { label: 'Wild Strawberries', max: 3, hint: '× 10 with all 8 tree species' },
    { label: 'Blackberries', max: 3, hint: '2 per plant symbol each' },
    { label: 'Hedgehogs', max: 3, hint: '2 per butterfly each' },
    { label: 'Stag Beetles', max: 2, hint: '1 per pawed animal symbol each' },
    { label: 'Tree Ferns', max: 3, hint: '6 per amphibian symbol each' },
    { label: 'Tree Frogs', max: 3, hint: '5 per Gnat each' },
    { label: 'Wood Ants', max: 3, hint: '2 per card below a tree each' },
    { label: 'Cards below your trees', max: 99, hint: 'For Wood Ants' },
    { label: 'Plant symbols', max: 99, hint: 'For Blackberries and Red Deer' },
    { label: 'Amphibian symbols', max: 99, hint: 'For Tree Ferns' },
    { label: 'Pawed animal symbols', max: 99, hint: 'For Stag Beetles' },
  ],
  [ // Beside the trees
    ...['Barbastelle Bats', 'Bechstein’s Bats', 'Brown Long-Eared Bats', 'Greater Horseshoe Bats']
      .map((label): Row => ({ label, max: 3, hint: '× 5 with 3 different bats' })),
    { label: 'European Hares', max: 11, hint: 'Squared' },
    { label: 'European Badgers', max: 4, points: 2 },
    { label: 'European Fat Dormice next to a bat', max: 4, points: 15 },
    { label: 'Squeakers', max: 4, points: 1 },
    { label: 'Wild Boar', max: 5, hint: '× 10 with a Squeaker' },
    { label: 'Roe Deer', max: 5, hint: '3 per card with their tree symbol' },
    { label: 'Cards with the tree symbol of a Roe Deer', max: 99, points: 3, hint: 'Count each Roe Deer itself, and add them up.' },
    { label: 'Red Deer', max: 5, hint: '1 per tree and plant symbol each' },
    { label: 'Fallow Deer', max: 4, hint: '3 per cloven-hoofed animal each' },
    { label: 'Lynxes', max: 6, hint: '× 10 with a Roe Deer' },
    { label: 'Wolves', max: 4, hint: '5 per deer each' },
    { label: 'Red Foxes', max: 5, hint: '2 per European Hare each' },
    { label: 'Gnats', max: 3, hint: '1 per bat each' },
    { label: 'Beech Martens', max: 5, hint: '5 per full tree each' },
    { label: 'Trees with a card on all 4 sides', max: 99, hint: 'For Beech Martens' },
  ],
];
const BUTTERFLY_SETS = [0, 0, 3, 6, 12, 20];
const add = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0);

/** The points of the rows whose value depends on other cards, or on the other forests. */
function forestPoints(group: number, player: number, players: number, inputsOf: GroupInputs): number {
  const forest = (other: number) => {
    const trees = inputsOf(other, 0);
    const count = add(trees.slice(0, 9));
    return { trees, count, lindens: trees[0] + trees[10], withBees: count + add(trees.slice(10, 14)) };
  };
  const { trees, count, lindens, withBees } = forest(player);
  const others = Array.from({ length: players }, (_, other) => forest(other));
  const allSpecies = trees.slice(0, 8).every((tree) => tree > 0);
  const top = inputsOf(player, 1);
  const bottom = inputsOf(player, 2);
  const side = inputsOf(player, 3);
  const butterflies = top.slice(7, 12);
  const bats = side.slice(0, 4);
  const [, , , , hares, , , squeakers, boar, roe, , red, fallow, lynxes, wolves, foxes, gnats, martens, fullTrees] = side;
  const deer = roe + red + fallow;
  switch (group) {
    case 0:
      return trees[0] * (others.every((other) => other.lindens <= lindens) ? 3 : 1) + (allSpecies ? 10 * trees[1] : 0)
        + (trees[4] + trees[11] >= 4 ? 5 * trees[4] : 0) + trees[5] * count + (trees[7] ? Math.min(trees[7] + trees[12], 7) ** 2 : 0);
    case 1:
      return 2 * top[4] * top[13] + 3 * top[5] * top[12] + (others.every((other) => other.withBees <= withBees) ? 10 * top[6] : 0)
        + [1, 2, 3, 4].reduce((sum, set) => sum + BUTTERFLY_SETS[butterflies.filter((butterfly) => butterfly >= set).length], 0);
    case 2:
      return (withBees >= 10 ? 10 * bottom[4] : 0) + (allSpecies ? 10 * bottom[5] : 0) + 2 * bottom[6] * bottom[13]
        + 2 * bottom[7] * add(butterflies) + bottom[8] * bottom[15] + 6 * bottom[9] * bottom[14] + 5 * bottom[10] * gnats
        + 2 * bottom[11] * bottom[12];
    default:
      return (bats.filter((bat) => bat > 0).length >= 3 ? 5 * add(bats) : 0) + hares ** 2 + (squeakers ? 10 * boar : 0)
        + red * (count + bottom[13]) + 3 * fallow * (deer + boar + squeakers) + (roe ? 10 * lynxes : 0) + 5 * wolves * deer
        + 2 * foxes * hares + gnats * add(bats) + 5 * martens * fullTrees;
  }
}

export const FOREST_SHUFFLE_CALCULATOR = grouped({
  optional: true, tabs: true, namedTabs: true, fields: [0, 1, 2, 3], slots: Math.max(...FOREST_ROWS.map((rows) => rows.length)),
  rows: (group) => FOREST_ROWS[group],
  extra: (group, player, values, _, inputsOf) => forestPoints(group, player, values.length, inputsOf),
});
