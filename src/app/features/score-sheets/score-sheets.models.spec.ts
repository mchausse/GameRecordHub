import { SCORE_SHEETS, ScoreSheetScore, ScoreSheetSlug, scoreSheetTotal, scoreSheetWinner, validScoreSheetScore } from './score-sheets.models';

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
      const values = SCORE_SHEETS[slug].fields.map(() => 0);
      const create = (items: number[]): ScoreSheetScore => ({ ...score(items), ...(slug === 'clank-catacombs' ? { outcome: 'lost' as const } : {}) });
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
});
