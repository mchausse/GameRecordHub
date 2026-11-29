import { concordiaBreakdown, concordiaManualTotal, concordiaTotal, determineConcordiaWinner, emptyConcordiaManualScore, emptyConcordiaScore } from './concordia.models';

describe('Concordia scoring', () => {
  it('calculates deity multipliers, printed specialist values, Vesta rounding and the bonus', () => {
    const score = emptyConcordiaScore();
    score.coins = 9;
    score.goods.brick = 1;
    score.houses.brick = 2;
    score.houses.wine = 3;
    score.provinces = 4;
    score.colonists = 3;
    score.cards = { vesta: 2, jupiter: 3, saturnus: 2, mercurius: 1, mars: 2 };
    score.specialists.brick = 5;
    score.specialists.wine = 4;
    expect(concordiaBreakdown(score, true)).toEqual({
      vesta: 2, jupiter: 9, saturnus: 8, mercurius: 4, mars: 12, minerva: 22, concordia: 7,
    });
    expect(concordiaTotal(score, true)).toBe(64);
    score.coins = 6;
    expect(concordiaBreakdown(score, false).vesta).toBe(0);
  });

  it('adds the Concordia bonus separately to manual deity points', () => {
    const score = { ...emptyConcordiaManualScore(), vesta: 12, minerva: 7 };
    expect(concordiaManualTotal(score, false)).toBe(19);
    expect(concordiaManualTotal(score, true)).toBe(26);
  });

  [2, 3, 4, 5].forEach((count) => {
    it(`resolves ${count}-player ties from the holder toward the right`, () => {
      const scores = Array(count).fill(10);
      expect(determineConcordiaWinner(scores, 0)).toBe(0);
      scores[0] = 0;
      expect(determineConcordiaWinner(scores, 0)).toBe(count - 1);
      scores[0] = 20;
      expect(determineConcordiaWinner(scores, count - 1)).toBe(0);
    });
  });
});
