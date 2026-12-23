import { SCORE_SHEETS, ScoreSheetScore, ScoreSheetSlug, scoreSheetIssue, scoreSheetTotal, scoreSheetWinner, validScoreSheetScore } from './score-sheets.models';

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
      const values = fields.map(({ min }) => min ?? 0);
      const create = (items: number[]): ScoreSheetScore => ({ ...score(items, tieBreak?.(items) ?? 0), ...(slug === 'clank-catacombs' ? { outcome: 'lost' as const } : {}) });
      expect(validScoreSheetScore(slug, create(values))).toBeTrue();
      expect(validScoreSheetScore(slug, create(values.slice(1)))).toBeFalse();
      expect(validScoreSheetScore(slug, create(values.map((value, index) => index === 0 ? -1 : value)))).toBeFalse();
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
    ['targi', [12, 18, 3, 1, 2, 2, 5], 41],
    ['its-a-wonderful-world', [14, 20, 5, 2, 4, 1, 15], 57],
    ['hansa-teutonica', [22, 3, 5, 4, 9, 6, 3, 1], 75],
    ['zenith', [3, 1, 0, 0, 0], 4],
    ['catan-duel', [2, 2, 1, 1, 0, 1], 8],
    ['catan', [2, 2, 1, 1, 1, 1], 11],
    ['mlem', [12, 20, 14, 2, 3, 3, 4], 73],
    ['dice-hospital', [60, 4, 3, 2, 7], 58],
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

  it('allows at most three Targi rows', () => {
    expect(validScoreSheetScore('targi', computed('targi', [0, 0, 0, 2, 2, 0, 0]))).toBeFalse();
    expect(validScoreSheetScore('targi', computed('targi', [0, 0, 0, 2, 1, 0, 0]))).toBeTrue();
  });
});
