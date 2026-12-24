import { SCORE_SHEETS, ScoreSheetScore, ScoreSheetSlug, completeScores, scoreSheetIssue, scoreSheetTotal, startingValue } from './score-sheets.models';
import {
  CASCADIA_CALCULATOR, FOREST_SHUFFLE_CALCULATOR, HARMONIES_CALCULATOR, KINGDOMINO_CALCULATOR, SUSHI_GO_CALCULATOR, SheetCalculator, habitatBonus, makiPoints, puddingPoints,
} from './sheet-calculators';

describe('sheet calculators', () => {
  /** Inputs with these values at the start of a group. */
  const inputs = (calculator: SheetCalculator, choices: number[], group = 0, ...values: number[]) => {
    const entry = [...choices, ...Array(calculator.size - choices.length).fill(0)];
    const start = calculator.choices.length + group * ((calculator.size - calculator.choices.length) / calculator.fields.length);
    values.forEach((value, index) => { entry[start + index] = value; });
    return entry;
  };
  const points = (calculator: SheetCalculator, choices: number[], group: number, ...values: number[]) => {
    const entry = inputs(calculator, choices, group, ...values);
    expect(calculator.valid([entry])).withContext(`${choices} ${group} ${values}`).toBeTrue();
    return calculator.points([entry])[0][group];
  };

  it('scores Harmonies landscapes on both board sides', () => {
    const harmonies = (side: number, group: number, ...values: number[]) => points(HARMONIES_CALCULATOR, [side], group, ...values);
    expect(harmonies(0, 0, 1, 2, 3)).toBe(28);
    expect(harmonies(0, 1, 2, 1, 1)).toBe(12);
    expect(harmonies(0, 2, 3)).toBe(15);
    expect(harmonies(1, 3, 2)).toBe(10);
    expect([0, 1, 2, 3, 4, 5, 6, 7, 9].map((length) => harmonies(0, 4, length))).toEqual([0, 0, 2, 5, 8, 11, 15, 19, 27]);
    expect(harmonies(1, 4, 3)).toBe(15);
  });

  it('scores every Cascadia card', () => {
    const cases: Array<[number, number, number[], number]> = [
      [0, 0, [3], 19], [0, 0, [6], 27], [0, 1, [2], 20], [0, 2, [2, 1, 1], 20], [0, 2, [2, 1, 0], 9], [0, 3, [1, 1, 1], 26],
      [1, 0, [1, 1, 1, 1], 29], [1, 1, [0, 0, 2, 0], 18], [1, 2, [1, 1, 0, 0, 0, 0, 0, 1], 34], [1, 3, [0, 0, 0, 0, 0, 1], 21],
      [2, 0, [1, 0, 0, 0, 0, 0, 1], 27], [2, 1, [0, 0, 1, 0, 1], 26], [2, 2, [1, 0, 1], 25], [2, 3, [5, 8], 13],
      [3, 0, [8], 26], [3, 1, [1], 0], [3, 1, [4], 12], [3, 2, [5], 15], [3, 3, [1, 1, 1], 20],
      [4, 0, [1, 0, 0, 0, 2], 11], [4, 1, [1, 1, 1], 15], [4, 2, [9], 9], [4, 3, [0, 1, 0, 1], 18],
    ];
    for (const [animal, card, values, expected] of cases) {
      expect(points(CASCADIA_CALCULATOR, [0, card, card, card, card, card], animal, ...values)).withContext(`${animal} ${card}`).toBe(expected);
    }
    expect(points(CASCADIA_CALCULATOR, [1, 0, 0, 0, 0, 0], 4, 1, 1, 1)).toBe(16);
    expect(points(CASCADIA_CALCULATOR, [2, 0, 0, 0, 0, 0], 2, 1, 1, 1)).toBe(25);
  });

  it('only accepts inputs that fit the choices, which every player shares', () => {
    const { valid } = CASCADIA_CALCULATOR;
    const cards = [0, 0, 0, 0, 0, 0];
    expect(valid([inputs(CASCADIA_CALCULATOR, cards), inputs(CASCADIA_CALCULATOR, cards)])).toBeTrue();
    expect(valid([inputs(CASCADIA_CALCULATOR, cards), inputs(CASCADIA_CALCULATOR, [0, 1, 0, 0, 0, 0])])).toBeFalse();
    expect(valid([inputs(CASCADIA_CALCULATOR, [1, 1, 0, 0, 0, 0])])).toBeFalse();
    expect(valid([inputs(CASCADIA_CALCULATOR, [3, 0, 0, 0, 0, 0])])).toBeFalse();
    expect(valid([inputs(CASCADIA_CALCULATOR, cards, 0, 1, 1)])).toBeFalse();
    expect(valid([inputs(CASCADIA_CALCULATOR, cards, 0, 12)])).toBeFalse();
    expect(valid([inputs(CASCADIA_CALCULATOR, cards, 0, 1.5)])).toBeFalse();
    expect(valid([inputs(CASCADIA_CALCULATOR, cards).slice(1)])).toBeFalse();
  });

  it('shares habitat bonuses for every player count', () => {
    const cases: Array<[number[], number[]]> = [
      [[6], [0]], [[7], [2]], [[5, 4], [2, 0]], [[4, 4], [1, 1]],
      [[6, 5, 4], [3, 1, 0]], [[6, 5, 5], [3, 0, 0]], [[6, 6, 5], [2, 2, 0]], [[5, 5, 5], [1, 1, 1]],
      [[2, 7, 3, 7], [0, 2, 0, 2]], [[4, 4, 4, 2], [1, 1, 1, 0]], [[4, 4, 4, 4], [1, 1, 1, 1]], [[5, 4, 3, 2], [3, 1, 0, 0]],
    ];
    for (const [sizes, bonus] of cases) expect(habitatBonus(sizes)).withContext(String(sizes)).toEqual(bonus);
  });

  it('scores the sets of a Sushi Go! round', () => {
    const sushi = (...values: number[]) => points(SUSHI_GO_CALCULATOR, [], 1, ...values);
    expect([0, 1, 2, 3, 4, 5, 6].map((dumplings) => sushi(0, 0, 0, dumplings))).toEqual([0, 1, 3, 6, 10, 15, 15]);
    expect(sushi(0, 3)).toBe(5);
    expect(sushi(0, 0, 5)).toBe(10);
    expect(sushi(0, 0, 0, 0, 1, 1, 1)).toBe(6);
    expect(sushi(0, 0, 0, 0, 0, 0, 0, 1, 1, 1)).toBe(18);
    expect(SUSHI_GO_CALCULATOR.points([[5], [3], [2]].map((maki) => inputs(SUSHI_GO_CALCULATOR, [], 2, ...maki))).map((entry) => entry[2])).toEqual([6, 3, 0]);
  });

  it('shares maki and pudding points', () => {
    const maki: Array<[number[], number[]]> = [
      [[5, 3], [6, 3]], [[4, 4], [3, 3]], [[5, 5, 3], [3, 3, 0]], [[5, 3, 3], [6, 1, 1]], [[5, 0, 0], [6, 0, 0]], [[0, 0], [0, 0]],
      [[2, 2, 2, 2, 1], [1, 1, 1, 1, 0]], [[6, 2, 2, 2, 2], [6, 0, 0, 0, 0]],
    ];
    for (const [rolls, expected] of maki) expect(makiPoints(rolls)).withContext(String(rolls)).toEqual(expected);
    const puddings: Array<[number[], number[]]> = [
      [[3, 1], [6, 0]], [[2, 2], [0, 0]], [[3, 1, 0], [6, 0, -6]], [[3, 0, 0], [6, -3, -3]], [[3, 3, 1], [3, 3, -6]],
      [[2, 2, 2], [0, 0, 0]], [[2, 1, 1, 1, 1], [6, -1, -1, -1, -1]],
    ];
    for (const [counts, expected] of puddings) expect(puddingPoints(counts)).withContext(String(counts)).toEqual(expected);
  });

  const empty = (slug: ScoreSheetSlug, calculated: boolean): ScoreSheetScore => ({
    values: SCORE_SHEETS[slug].fields.map(startingValue), tieBreak: 0, ...(calculated ? { inputs: Array(SCORE_SHEETS[slug].calculator!.size).fill(0) } : {}),
  });

  it('fills in values and tie-breaks, and rejects scores that were changed afterwards', () => {
    const [first, second] = [empty('sushi-go', true), empty('sushi-go', true)];
    first.inputs![0] = 4;
    first.values[3] = 2;
    const scores = completeScores('sushi-go', [first, second]);
    expect(scores.map((score) => scoreSheetTotal('sushi-go', score))).toEqual([12, 0]);
    expect(scores[0].tieBreak).toBe(2);
    expect(scoreSheetIssue('sushi-go', scores)).toBeNull();
    expect(scoreSheetIssue('sushi-go', [{ ...scores[0], values: [7, 0, 0, 2, 6] }, scores[1]])).not.toBeNull();
    expect(scoreSheetIssue('sushi-go', [empty('sushi-go', false), empty('sushi-go', false)])).not.toBeNull();
  });

  it('takes Harmonies and Cascadia points with or without the calculator, but not a mix', () => {
    for (const slug of ['harmonies', 'cascadia'] as const) {
      for (const calculated of [true, false]) {
        expect(scoreSheetIssue(slug, completeScores(slug, [empty(slug, calculated), empty(slug, calculated)]))).withContext(slug).toBeNull();
      }
      expect(scoreSheetIssue(slug, [empty(slug, true), empty(slug, false)])).not.toBeNull();
    }
    expect(scoreSheetIssue('azul', [{ ...empty('azul', false), inputs: [] }])).not.toBeNull();
  });

  it('multiplies the squares and crowns of every Kingdomino property', () => {
    expect(points(KINGDOMINO_CALCULATOR, [], 2, 5, 2, 3, 1, 4, 0)).toBe(13);
    expect(KINGDOMINO_CALCULATOR.size).toBe(36);
  });

  describe('Forest Shuffle', () => {
    const ROWS = FOREST_SHUFFLE_CALCULATOR.groups([]);
    /** A forest from the counts of its rows, by label. */
    const forest = (counts: Record<string, number>) => {
      const entry = Array(FOREST_SHUFFLE_CALCULATOR.size).fill(0);
      const slots = FOREST_SHUFFLE_CALCULATOR.size / 4;
      for (const [label, count] of Object.entries(counts)) {
        const group = ROWS.findIndex((rows) => rows.some((row) => row.label === label));
        expect(group).withContext(label).not.toBe(-1);
        entry[group * slots + ROWS[group].findIndex((row) => row.label === label)] = count;
      }
      return entry;
    };
    const total = (counts: Record<string, number>, ...others: Array<Record<string, number>>) => {
      const entries = [counts, ...others].map(forest);
      expect(FOREST_SHUFFLE_CALCULATOR.valid(entries)).toBeTrue();
      return FOREST_SHUFFLE_CALCULATOR.points(entries)[0].reduce((sum, value) => sum + value, 0);
    };
    const species = { 'Linden Trees': 1, Oaks: 1, 'Silver Firs': 1, Birches: 1, Beeches: 1, Sycamores: 1, 'Douglas Firs': 1, 'Horse Chestnuts': 1 };

    const cases: Array<[string, Record<string, number>, Record<string, number>, number]> = [
      ['three Beeches', { Beeches: 3 }, {}, 0], ['four Beeches', { Beeches: 4 }, {}, 20],
      ['three Beeches and a bee', { Beeches: 3, 'Violet Carpenter Bees on Beeches': 1 }, {}, 15],
      ['Horse Chestnuts', { 'Horse Chestnuts': 4 }, {}, 16], ['many Horse Chestnuts', { 'Horse Chestnuts': 9 }, {}, 49],
      ['a Horse Chestnut with a bee', { 'Horse Chestnuts': 2, 'Violet Carpenter Bees on Horse Chestnuts': 1 }, {}, 9],
      ['the most Lindens', { 'Linden Trees': 3 }, { 'Linden Trees': 3 }, 9], ['fewer Lindens', { 'Linden Trees': 3 }, { 'Linden Trees': 4 }, 3],
      ['Oaks without every tree', { Oaks: 2 }, {}, 0],
      // 3 + 10 + 1 + 0 + 8 + 5 + 1, with 8 trees of 8 species.
      ['every tree species', species, {}, 28],
      ['Wild Strawberries with every tree species', { ...species, 'Wild Strawberries': 1 }, {}, 38],
      ['Sycamores and saplings', { Sycamores: 2, 'Tree saplings': 3 }, {}, 10],
      ['butterfly sets', { 'Peacock Butterflies': 2, 'Purple Emperors': 2, 'Large Tortoiseshells': 1 }, {}, 9],
      ['Hedgehogs', { Hedgehogs: 2, 'Peacock Butterflies': 1 }, {}, 4],
      ['Fireflies and Fire Salamanders', { Fireflies: 3, 'Fire Salamanders': 2 }, {}, 30],
      ['two kinds of bats', { 'Barbastelle Bats': 2, 'Bechstein’s Bats': 1 }, {}, 0],
      ['three kinds of bats and a Gnat', { 'Barbastelle Bats': 2, 'Bechstein’s Bats': 1, 'Greater Horseshoe Bats': 1, Gnats: 1 }, {}, 24],
      ['Hares and Red Foxes', { 'European Hares': 3, 'Red Foxes': 2 }, {}, 21],
      ['Boar without and with a Squeaker', { 'Wild Boar': 2, Squeakers: 1 }, {}, 21],
      ['deer', { 'Red Deer': 1, 'Fallow Deer': 1, 'Roe Deer': 1, Wolves: 1, Lynxes: 1, 'Plant symbols': 4 }, {}, 38],
      ['the most trees', { 'Great Spotted Woodpeckers': 1, Birches: 2 }, { Birches: 2 }, 12], ['fewer trees', { 'Great Spotted Woodpeckers': 1, Birches: 2 }, { Birches: 3 }, 2],
      ['Mosses', { Mosses: 1, Birches: 9, 'Tree saplings': 1 }, {}, 19], ['Beech Martens', { 'Beech Martens': 2, 'Trees with a card on all 4 sides': 3 }, {}, 30],
      ['animals that count symbols', { Goshawks: 1, 'Bird symbols': 4, Bullfinches: 2, 'Insect symbols': 3, 'Tree Ferns': 1, 'Amphibian symbols': 2 }, {}, 36],
    ];
    for (const [name, counts, other, expected] of cases) {
      it(`scores ${name}`, () => expect(total(counts, other)).toBe(expected));
    }

    it('keeps the number of inputs that the security rules expect', () => expect(FOREST_SHUFFLE_CALCULATOR.size).toBe(76));
  });
});
