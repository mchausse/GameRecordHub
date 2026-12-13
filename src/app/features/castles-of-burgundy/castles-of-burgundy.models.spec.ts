import { burgundyFinalPoints, burgundyTotal, determineBurgundyWinner, emptyBurgundyPlayer } from './castles-of-burgundy.models';
import type { BurgundyFinalScore, BurgundyPlayerCount } from './castles-of-burgundy.models';

describe('Castles of Burgundy scoring', () => {
  ([2, 3, 4] as BurgundyPlayerCount[]).forEach((count) => {
    it(`breaks ${count}-player ties by fewer empty spaces, then later turn order`, () => {
      const results = Array.from({ length: count }, (_, i) => ({ total: 100, emptySpaces: 3, finalTurnOrder: i + 1 }));
      expect(determineBurgundyWinner(results)).toBe(count - 1);
      results[0].emptySpaces = 2;
      expect(determineBurgundyWinner(results)).toBe(0);
      results[count - 1].total = 101;
      expect(determineBurgundyWinner(results)).toBe(count - 1);
      results[0].finalTurnOrder = results[1].finalTurnOrder;
      expect(() => determineBurgundyWinner(results)).toThrow();
    });
  });

  it('calculates leftover resources and all end-game knowledge tiles', () => {
    const score = {
      unsoldGoods: 3, silverlings: 2, workers: 5, knowledge15SoldTypes: 4,
      knowledge16To23Buildings: 6, knowledge24AnimalTypes: 3, knowledge25SoldTiles: 11,
      knowledge26Bonuses: 2,
    };
    expect(burgundyFinalPoints(score)).toBe(70);
    expect(burgundyFinalPoints({ ...score, workers: 4 })).toBe(70);
    expect(burgundyTotal({ ...emptyBurgundyPlayer(0), running: 125, finalScore: score })).toBe(195);
    expect(() => burgundyFinalPoints({ ...score, knowledge24AnimalTypes: 5 })).toThrow();
  });

  const bonuses: { key: keyof BurgundyFinalScore; points: number }[] = [
    { key: 'unsoldGoods', points: 1 },
    { key: 'silverlings', points: 1 },
    { key: 'knowledge15SoldTypes', points: 3 },
    { key: 'knowledge16To23Buildings', points: 4 },
    { key: 'knowledge24AnimalTypes', points: 4 },
    { key: 'knowledge25SoldTiles', points: 1 },
    { key: 'knowledge26Bonuses', points: 2 },
  ];
  bonuses.forEach(({ key, points }) => {
    it(`adds ${points} points per ${key} independently`, () => {
      const score = emptyBurgundyPlayer(0).finalScore;
      const initial = burgundyFinalPoints(score);
      score[key]++;
      expect(burgundyFinalPoints(score) - initial).toBe(points);
      score[key]++;
      expect(burgundyFinalPoints(score)).toBe(points * 2);
    });
  });

  it('awards one point for each complete pair of workers', () => {
    const score = emptyBurgundyPlayer(0).finalScore;
    for (let workers = 0; workers <= 5; workers++) {
      score.workers = workers;
      expect(burgundyFinalPoints(score)).toBe(Math.floor(workers / 2));
    }
  });
});
