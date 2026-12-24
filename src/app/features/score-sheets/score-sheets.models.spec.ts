import { SCORE_SHEETS, ScoreSheetScore, ScoreSheetSlug, scoreSheetIssue, scoreSheetTotal, scoreSheetWinner, startingValue, validScoreSheetScore } from './score-sheets.models';

describe('Base-game score sheets', () => {
  const score = (values: number[], tieBreak = 0): ScoreSheetScore => ({ values, tieBreak });

  it('adds Azul final bonuses to the score track and uses rows to break ties', () => {
    const first = score([50, 2, 1, 1], 2);
    const second = score([61, 1, 0, 1], 1);
    expect(scoreSheetTotal('azul', first)).toBe(71);
    expect(scoreSheetTotal('azul', second)).toBe(73);
    second.values[0] = 59;
    expect(scoreSheetWinner('azul', [first, second])).toBe(0);
    expect(validScoreSheetScore('azul', score([0, 6, 0, 0], 6))).toBeFalse();
    expect(validScoreSheetScore('azul', score([0, 1, 0, 0], 0))).toBeFalse();
  });

  for (const slug of ['harmonies', 'wingspan'] as const) {
    it(`sums ${slug} categories and breaks ties with the correct extra input`, () => {
      const first = score([1, 2, 3, 4, 5, 6], 2);
      const second = score([6, 5, 4, 3, 2, 1], 3);
      expect(scoreSheetTotal(slug, first)).toBe(21);
      expect(scoreSheetWinner(slug, [first, second])).toBe(1);
      second.tieBreak = 2;
      expect(scoreSheetWinner(slug, [first, second])).toBeNull();
      expect(scoreSheetWinner(slug, [first])).toBeNull();
    });
  }

  for (const slug of Object.keys(SCORE_SHEETS) as ScoreSheetSlug[]) {
    it(`rejects invalid ${slug} inputs`, () => {
      const { fields, tieBreak } = SCORE_SHEETS[slug];
      const values = fields.map(startingValue);
      const create = (items: number[]): ScoreSheetScore => ({ ...score(items, tieBreak?.(items) ?? 0), ...(slug === 'clank-catacombs' ? { outcome: 'lost' as const } : {}) });
      expect(validScoreSheetScore(slug, create(values))).toBeTrue();
      expect(validScoreSheetScore(slug, create(values.slice(1)))).toBeFalse();
      expect(validScoreSheetScore(slug, create(values.map((value, index) => index === 0 ? (fields[0].min ?? 0) - 1 : value)))).toBeFalse();
      expect(validScoreSheetScore(slug, create(values.map((value, index) => index === 0 ? 1.5 : value)))).toBeFalse();
    });
  }

  it('scores Catacombs outcomes, mastery and artifact tie-breaks', () => {
    const escaped: ScoreSheetScore = { values: [10, 4, 3, 5], tieBreak: 10, outcome: 'escaped' };
    const rescued: ScoreSheetScore = { values: [15, 20, 2, 5], tieBreak: 15, outcome: 'rescued' };
    const lost: ScoreSheetScore = { values: [30, 99, 99, 99], tieBreak: 0, outcome: 'lost' };
    expect(scoreSheetTotal('clank-catacombs', escaped)).toBe(42);
    expect(scoreSheetTotal('clank-catacombs', rescued)).toBe(42);
    expect(scoreSheetTotal('clank-catacombs', lost)).toBe(0);
    expect(scoreSheetWinner('clank-catacombs', [escaped, rescued, lost])).toBe(1);
    expect(validScoreSheetScore('clank-catacombs', escaped)).toBeTrue();
    expect(validScoreSheetScore('clank-catacombs', { ...escaped, values: [0, 4, 3, 5], tieBreak: 0 })).toBeFalse();
    expect(validScoreSheetScore('clank-catacombs', { ...lost, tieBreak: 30 })).toBeFalse();
    expect(validScoreSheetScore('clank-catacombs', { ...escaped, outcome: undefined })).toBeFalse();
  });

  const computed = (slug: ScoreSheetSlug, values: number[]): ScoreSheetScore => score(values, SCORE_SHEETS[slug].tieBreak!(values));

  const totals: Array<[ScoreSheetSlug, number[], number]> = [
    ['agricola', [5, 3, 8, 2, 4, 3, 1, 2, 2, 0, 5, 5, 6, 0, 4], 49],
    ['agricola', [0, 0, 0, 0, 0, 0, 0, 13, 0, 0, 0, 2, 0, 3, 0], -23],
    ['agricola', [15, 9, 30, 30, 30, 30, 30, 0, 0, 2, 0, 2, 0, 0, 0], 36],
    ['scythe', [13, 6, 9, 7, 5, 20, 9, 12], 100],
    ['scythe', [12, 6, 9, 7, 5, 20, 9, 12], 82],
    ['scythe', [6, 1, 2, 3, 0, 4, 1, 0], 12],
    ['targi', [12, 18, 3, 1, 2, 2, 5], 41],
    ['its-a-wonderful-world', [14, 20, 5, 2, 4, 1, 15], 57],
    ['hansa-teutonica', [22, 3, 5, 4, 9, 6, 3, 1], 75],
    ['zenith', [3, 1, 0, 0, 0], 4],
    ['catan-duel', [2, 2, 1, 1, 0, 1], 8],
    ['catan', [2, 2, 1, 1, 1, 1], 11],
    ['mlem', [12, 20, 14, 2, 3, 3, 4], 73],
    ['dice-hospital', [60, 4, 3, 2, 7], 58],
    ['ticket-to-ride', [60, 40, 8, 1, 4], 102],
    ['carcassonne', [60, 4, 5, 6, 3], 84],
    ['terraforming-mars', [35, 2, 7, 5, 8, 20, 12], 85],
    ['dune-imperium-uprising', [10, 1, 2, 3, 4, 1], 10],
    ['everdell', [30, 5, 8, 4, 9, 3, 2], 56],
    ['7-wonders', [9, 2, 8, 10, 12, 4, 6, 3, 1, 2], 62],
    ['7-wonders-duel', [12, 6, 4, 5, 9, 7, 5, 10, 0], 51],
  ];
  for (const [slug, values, total] of totals) {
    it(`calculates a ${slug} total`, () => {
      expect(scoreSheetTotal(slug, computed(slug, values))).toBe(total);
      expect(validScoreSheetScore(slug, computed(slug, values))).toBeTrue();
      expect(validScoreSheetScore(slug, score(values, 99_999))).toBeFalse();
    });
  }

  it('scores every Hansa Teutonica bonus marker and MLEM mission step', () => {
    const hansa = (markers: number) => scoreSheetTotal('hansa-teutonica', computed('hansa-teutonica', [0, 0, markers, 0, 0, 0, 1, 0]));
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 14].map(hansa)).toEqual([0, 1, 3, 3, 6, 6, 10, 10, 15, 15, 21, 21]);
    const mlem = (missions: number) => scoreSheetTotal('mlem', computed('mlem', [0, 0, 0, 0, 0, missions, 0]));
    expect([0, 1, 2, 3].map(mlem)).toEqual([0, 2, 5, 10]);
  });

  /** Each case has equal totals; the second player wins, or nobody does. */
  const ties: Array<[ScoreSheetSlug, string, number[], number[], number | null]> = [
    ['targi', 'gold before goods', [10, 0, 0, 0, 0, 1, 9], [10, 0, 0, 0, 0, 2, 0], 1],
    ['targi', 'goods after gold', [10, 0, 0, 0, 0, 1, 1], [10, 0, 0, 0, 0, 1, 2], 1],
    ['its-a-wonderful-world', 'cards before tokens', [5, 0, 5, 0, 0, 0, 10], [9, 0, 1, 0, 0, 0, 11], 1],
    ['its-a-wonderful-world', 'tokens after cards', [10, 0, 0, 0, 0, 0, 10], [8, 0, 1, 0, 1, 0, 10], 1],
    ['hansa-teutonica', 'fewest Actions upgrades', [0, 0, 0, 0, 0, 5, 2, 2], [10, 0, 0, 0, 0, 0, 1, 1], 1],
    ['hansa-teutonica', 'network points', [10, 0, 0, 0, 0, 0, 1, 1], [0, 0, 0, 0, 0, 5, 2, 1], 1],
    ['mlem', 'nothing', [10, 0, 0, 0, 0, 0, 0], [0, 0, 0, 2, 0, 0, 0], null],
    ['dice-hospital', 'fewest patients left', [20, 0, 0, 3, 18], [20, 0, 0, 2, 2], 1],
    ['dice-hospital', 'highest dice', [20, 0, 0, 2, 5], [20, 0, 0, 2, 6], 1],
    ['ticket-to-ride', 'completed tickets', [20, 0, 0, 1, 1], [30, 0, 0, 0, 2], 1],
    ['ticket-to-ride', 'the longest path', [30, 0, 0, 0, 2], [20, 0, 0, 1, 2], 1],
    ['ticket-to-ride', 'nothing after both', [20, 0, 0, 1, 2], [20, 0, 0, 1, 2], null],
    ['carcassonne', 'nothing', [10, 0, 0, 0, 1], [13, 0, 0, 0, 0], null],
    ['terraforming-mars', 'MegaCredits', [20, 0, 0, 0, 0, 0, 5], [20, 0, 0, 0, 0, 0, 6], 1],
    ['ark-nova', 'supported projects', [79, 18, 3], [73, 20, 4], 1],
    ['dune-imperium-uprising', 'spice first', [10, 1, 99, 99, 99, 1], [10, 2, 0, 0, 0, 0], 1],
    ['dune-imperium-uprising', 'troops before the last Reveal turn', [10, 1, 1, 1, 1, 1], [10, 1, 1, 1, 2, 0], 1],
    ['dune-imperium-uprising', 'the last Reveal turn', [10, 1, 1, 1, 1, 0], [10, 1, 1, 1, 1, 1], 1],
    ['everdell', 'events before resources', [10, 0, 0, 0, 0, 1, 99], [10, 0, 0, 0, 0, 2, 0], 1],
    ['everdell', 'resources', [10, 0, 0, 0, 0, 1, 1], [10, 0, 0, 0, 0, 1, 2], 1],
    ['7-wonders', 'coins', [2, 0, 3, 0, 0, 0, 0, 0, 0, 0], [2, 0, 5, 0, 0, 0, 0, 0, 0, 0], 1],
    ['7-wonders-duel', 'civilian cards', [4, 6, 0, 0, 0, 0, 0, 0, 0], [5, 5, 0, 0, 0, 0, 0, 0, 0], 1],
    ['7-wonders-duel', 'nothing after civilian cards', [5, 0, 5, 0, 0, 0, 0, 0, 0], [5, 5, 0, 0, 0, 0, 0, 0, 0], null],
    ['catan', 'the last turn', [5, 2, 1, 0, 0, 0], [3, 3, 1, 0, 0, 1], 1],
  ];
  for (const [slug, reason, first, second, winner] of ties) {
    it(`breaks a ${slug} tie with ${reason}`, () => {
      const scores = [computed(slug, first), computed(slug, second)];
      expect(scoreSheetTotal(slug, scores[0])).toBe(scoreSheetTotal(slug, scores[1]));
      expect(scoreSheetWinner(slug, scores)).toBe(winner);
    });
  }

  it('finds the Zenith winner from the victory conditions, not the number of discs', () => {
    const zenith = (...values: number[]) => computed('zenith', values);
    const other = zenith(0, 2, 2, 0, 0);
    expect(scoreSheetWinner('zenith', [zenith(3, 0, 0, 0, 0), other])).toBe(0);
    expect(scoreSheetWinner('zenith', [other, zenith(1, 1, 1, 1, 0)])).toBe(1);
    expect(scoreSheetWinner('zenith', [other, zenith(2, 0, 0, 2, 1)])).toBe(1);
    expect(scoreSheetIssue('zenith', [other, other])?.key).toContain('victory condition');
    expect(scoreSheetIssue('zenith', [zenith(3, 0, 0, 0, 0), zenith(0, 3, 0, 0, 0)])?.key).toContain('victory condition');
    expect(scoreSheetIssue('zenith', [zenith(3, 0, 0, 0, 0), other])).toBeNull();
  });

  it('waits for the Catan targets and gives each unique card to one player', () => {
    const catan = (...values: number[]) => computed('catan', values);
    const low = catan(5, 0, 0, 0, 0, 0);
    expect(scoreSheetIssue('catan', [low, low, low])).toEqual({ key: '{{count}} points needed to finish', count: 10 });
    expect(scoreSheetIssue('catan', [catan(2, 3, 0, 1, 0, 1), low, low])).toBeNull();
    expect(scoreSheetIssue('catan', [catan(2, 3, 0, 1, 0, 1), catan(1, 0, 0, 1, 0, 0), low])?.key).toContain('invalid');
    expect(scoreSheetIssue('catan-duel', [computed('catan-duel', [3, 2, 0, 0, 0, 1]), computed('catan-duel', [2, 0, 0, 0, 0, 0])])).toBeNull();
  });

  it('matches the Ark Nova board and the examples of its rulebook', () => {
    // Appeal needed for 0 points at each number of conservation points.
    for (const [conservation, target] of [[0, 114], [10, 94], [16, 76], [18, 70], [20, 64], [35, 19]]) {
      expect(scoreSheetTotal('ark-nova', computed('ark-nova', [target, conservation, 0]))).withContext(String(conservation)).toBe(0);
    }
    expect(scoreSheetTotal('ark-nova', computed('ark-nova', [72, 16, 0]))).toBe(-4);
    expect(scoreSheetTotal('ark-nova', computed('ark-nova', [79, 18, 0]))).toBe(9);
  });

  it('scores 7 Wonders science by symbol and by set, and coins in threes', () => {
    const wonders = (coins: number, ...symbols: number[]) =>
      scoreSheetTotal('7-wonders', computed('7-wonders', [0, 0, coins, 0, 0, 0, 0, ...symbols]));
    expect(wonders(0, 3, 0, 0)).toBe(9);
    expect(wonders(0, 1, 1, 1)).toBe(10);
    expect(wonders(0, 2, 2, 3)).toBe(31);
    expect([0, 2, 3, 8].map((coins) => wonders(coins, 0, 0, 0))).toEqual([0, 0, 1, 2]);
  });

  it('lets a 7 Wonders Duel supremacy win with fewer points', () => {
    const duel = (...values: number[]) => computed('7-wonders-duel', values);
    const ahead = duel(30, 0, 0, 0, 0, 0, 10, 0, 0);
    const supremacy = duel(0, 0, 0, 0, 0, 0, 0, 0, 1);
    expect(scoreSheetWinner('7-wonders-duel', [ahead, supremacy])).toBe(1);
    expect(scoreSheetWinner('7-wonders-duel', [supremacy, ahead])).toBe(0);
    expect(scoreSheetIssue('7-wonders-duel', [supremacy, supremacy])?.key).toContain('invalid');
    expect(validScoreSheetScore('7-wonders-duel', duel(0, 0, 0, 0, 0, 0, 3, 0, 0))).toBeFalse();
  });

  it('keeps Agricola houses to one material and breaks ties with building resources', () => {
    const farm = (clay: number, stone: number, left: number) => computed('agricola', [2, 1, 1, 1, 1, 1, 1, 0, 0, clay, stone, 2, 0, 0, left]);
    expect(validScoreSheetScore('agricola', farm(2, 1, 0))).toBeFalse();
    expect(scoreSheetWinner('agricola', [farm(2, 0, 3), farm(0, 1, 5)])).toBe(1);
  });

  it('breaks Scythe ties in the order of its rulebook', () => {
    // The same 40 points each time, with one more of a single thing.
    const player = (change: Partial<Record<number, number>>) =>
      computed('scythe', [0, 1, 2, 4, 0, 20, 5, 5].map((value, index) => change[index] ?? value));
    const base = player({});
    for (const [stronger, weaker] of [[6, 7], [7, 0]]) {
      expect(scoreSheetWinner('scythe', [player({ [weaker]: 6 }), player({ [stronger]: 6 })])).toBe(1);
    }
    expect(scoreSheetWinner('scythe', [base, player({})])).toBeNull();
  });

  it('allows at most three Targi rows', () => {
    expect(validScoreSheetScore('targi', computed('targi', [0, 0, 0, 2, 2, 0, 0]))).toBeFalse();
    expect(validScoreSheetScore('targi', computed('targi', [0, 0, 0, 2, 1, 0, 0]))).toBeTrue();
  });

  // Worked examples of the later games: slug, values, total and tie-break.
  const examples: Array<[ScoreSheetSlug, number[], number, number]> = [
    ['splendor', [12, 1, 14], 15, 76],
    ['splendor-duel', [12, 10, 5], 12, 1], ['splendor-duel', [19, 9, 9], 19, 0], ['splendor-duel', [10, 0, 10], 10, 1], ['splendor-duel', [20, 0, 0], 20, 1],
    ['kingdomino', [24, 12, 0, 8, 6, 3, 15, 9, 11], 68, 911],
    ['qwixx', [12, 5, 3, 1, 1], 95, 0],
    ['yahtzee', [3, 6, 9, 12, 15, 18, 35, 20, 24, 1, 1, 1, 1, 2, 30], 517, 0], ['yahtzee', [3, 6, 9, 12, 15, 12, 0, 0, 0, 0, 0, 0, 0, 0, 5], 62, 0],
    ['patchwork', [20, 1, 5, 1], 17, 1], ['patchwork', [3, 0, 81, 0], -159, 0],
    ['forest-shuffle', [80, 45, 30, 120, 14], 289, 0],
    ['calico', [30, 2, 1, 1, 1, 1, 5], 83, 605],
    ['point-salad', [-16, 14, 10, 6], 8, 6],
    ['faraway', [10, 12, 8, 9, 0, 14, 4, 24, 11, 3], 92, 96],
    ['great-western-trail', [23, 8, 12, 6, 9, 20, 7, 3, 2, 1, 1], 82, 0], ['great-western-trail', [4, 0, -6, 0, 0, 0, -9, 0, 0, 0, 0], -15, 0],
    ['lost-ruins-of-arnak', [18, 11, 4, 3, 3, 14, 2, 1, 2], 69, 3018], ['lost-ruins-of-arnak', [1, 0, 0, 0, 0, 0, 9, 1, 0], -10, 1],
    ['brass-birmingham', [12, 24, 30, 61, 5, 17, 42], 132, 27042], ['brass-birmingham', [0, 0, 0, 0, -9, -10, 0], -9, 0],
    ['viticulture', [22, 5, 9, 11], 22, 5009011],
    ['earth', [60, 5, 22, 30, 41, 15, 12, 17, 8, 3, 25], 202, 803025030022],
    ['seti', [120, 14, 22, 9], 165, 0],
  ];
  for (const [slug, values, total, tieBreak] of examples) {
    it(`scores ${slug} with ${values.join(', ')}`, () => {
      const result = score(values, SCORE_SHEETS[slug].tieBreak!(values));
      expect(validScoreSheetScore(slug, result)).toBeTrue();
      expect(scoreSheetTotal(slug, result)).toBe(total);
      expect(result.tieBreak).toBe(tieBreak);
    });
  }

  it('rejects entries that the later games do not allow', () => {
    const valid = (slug: ScoreSheetSlug, values: number[]) => validScoreSheetScore(slug, score(values, SCORE_SHEETS[slug].tieBreak!(values)));
    expect(valid('yahtzee', [0, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])).toBeFalse();
    expect(valid('yahtzee', [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0])).toBeFalse();
    expect(valid('yahtzee', [0, 0, 0, 0, 0, 0, 0, 4, 0, 0, 0, 0, 0, 0, 0])).toBeFalse();
    expect(valid('splendor-duel', [5, 0, 6])).toBeFalse();
    expect(valid('kingdomino', [0, 0, 0, 0, 0, 0, 7, 0, 0])).toBeFalse();
  });

  it('finds the winner of the later games from their own rules', () => {
    const entry = (slug: ScoreSheetSlug, values: number[]) => score(values, SCORE_SHEETS[slug].tieBreak!(values));
    // 10 crowns beat 19 points, and two winning conditions or none cannot be saved.
    expect(scoreSheetWinner('splendor-duel', [entry('splendor-duel', [19, 9, 9]), entry('splendor-duel', [5, 10, 2])])).toBe(1);
    expect(scoreSheetIssue('splendor-duel', [entry('splendor-duel', [19, 9, 9]), entry('splendor-duel', [5, 9, 2])])).not.toBeNull();
    // Fewer cards win Splendor, and the later player wins Point Salad.
    expect(scoreSheetWinner('splendor', [entry('splendor', [15, 0, 14]), entry('splendor', [15, 0, 12])])).toBe(1);
    expect(scoreSheetIssue('splendor', [entry('splendor', [14, 0, 14]), entry('splendor', [13, 0, 12])])).not.toBeNull();
    expect(scoreSheetWinner('point-salad', [entry('point-salad', [30, 0, 0, 1]), entry('point-salad', [30, 0, 0, 2])])).toBe(1);
    expect(scoreSheetWinner('faraway', [entry('faraway', [9, 0, 0, 0, 0, 0, 0, 0, 0, 4]), entry('faraway', [9, 0, 0, 0, 0, 0, 0, 0, 0, 12])])).toBe(0);
    expect(scoreSheetWinner('yahtzee', [entry('yahtzee', Array(15).fill(0)), entry('yahtzee', Array(15).fill(0))])).toBeNull();
  });
});
