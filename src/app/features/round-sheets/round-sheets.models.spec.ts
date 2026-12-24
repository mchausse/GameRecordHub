import {
  ROUND_SHEETS, SheetRound, fromStoredRounds, isRoundSheetComplete, roundPoints, roundSheetWinner, roundTotals, toStoredRounds, trickRound, validRounds, validTricks,
} from './round-sheets.models';

describe('round sheets', () => {
  const round = (scores: number[], ender: number | null = 0): SheetRound => ({ scores, ender });

  it('doubles the Skyjo points of a player who ends a round without the only lowest score', () => {
    const cases: Array<[number[], number]> = [
      [[10, 5], 20], [[10, 10], 20], [[5, 10], 5], [[0, -3], 0], [[-2, -5], -2], [[7, 9, 7], 14],
    ];
    for (const [scores, points] of cases) expect(roundPoints('skyjo', round(scores), 0)).withContext(String(scores)).toBe(points);
    expect(roundPoints('skyjo', round([10, 5]), 1)).toBe(5);
    expect(roundPoints('scattergories', round([10, 5], null), 0)).toBe(10);
  });

  it('adds rounds and finds the right winner', () => {
    const skyjo = roundTotals('skyjo', [round([20, 30], 0), round([30, 25], 0), round([25, 60], 1)]);
    expect(skyjo).toEqual([105, 175]);
    expect(roundSheetWinner('skyjo', skyjo)).toBe(0);
    expect(roundSheetWinner('skyjo', [40, 100, 40])).toBeNull();
    const scattergories = roundTotals('scattergories', [round([8, 6, 9], null), round([4, 7, 2], null)]);
    expect(scattergories).toEqual([12, 13, 11]);
    expect(roundSheetWinner('scattergories', scattergories)).toBe(1);
  });

  it('stores rounds in a flat list and restores them', () => {
    for (const rounds of [[round([1, 2, 3], 2), round([4, 5, 6], 0)], [round([1, 2, 3], null)]]) {
      expect(fromStoredRounds(toStoredRounds(rounds), 3)).toEqual(rounds);
    }
  });

  it('ends Skyjo at 100 points', () => {
    expect(isRoundSheetComplete('skyjo', [99, 20], 1)).toBeFalse();
    expect(isRoundSheetComplete('skyjo', [100, 20], 1)).toBeTrue();
    expect(isRoundSheetComplete('scattergories', [0, 0], 1)).toBeFalse();
  });

  it('plays Flip 7 to 200 points and until one player leads', () => {
    expect(isRoundSheetComplete('flip-7', [199, 20, 30], 1)).toBeFalse();
    expect(isRoundSheetComplete('flip-7', [205, 205, 30], 1)).toBeFalse();
    expect(isRoundSheetComplete('flip-7', [205, 210, 205], 1)).toBeTrue();
    expect(roundSheetWinner('flip-7', [205, 210, 205])).toBe(1);
    expect(validRounds('flip-7', [round([171, 0, 0], null)], 3)).toBeTrue();
    expect(validRounds('flip-7', [round([172, 0, 0], null)], 3)).toBeFalse();
  });

  const tricks = (slug: 'skull-king' | 'wizard', number: number, ...entries: Array<[number, number, number?]>) =>
    trickRound(ROUND_SHEETS[slug].bidding!, entries.map(([bid, won, bonus = 0]) => ({ bid, tricks: won, bonus })), number);

  it('scores Skull King bids, zero bids and bonuses', () => {
    expect(tricks('skull-king', 7, [3, 3, 50], [2, 4, 30], [0, 0], [0, 1], [2, 0, -20], [0, 0, 20]).scores).toEqual([110, -20, 70, -70, -40, 90]);
  });

  it('scores Wizard bids', () => {
    expect(tricks('wizard', 5, [2, 2], [0, 0], [1, 3], [4, 0]).scores).toEqual([40, 20, -20, -40]);
  });

  it('checks the tricks of each round', () => {
    const valid = (slug: 'skull-king' | 'wizard', number: number, ...entries: Array<[number, number, number?]>) =>
      validTricks(ROUND_SHEETS[slug].bidding!, tricks(slug, number, ...entries).entries!, number);
    expect(valid('wizard', 2, [1, 1], [0, 1], [0, 0])).toBeTrue();
    expect(valid('wizard', 2, [1, 1], [0, 0], [0, 0])).toBeFalse();
    expect(valid('skull-king', 2, [1, 1], [0, 0])).toBeTrue();
    expect(valid('skull-king', 2, [2, 2], [0, 1])).toBeFalse();
    expect(valid('skull-king', 2, [3, 0], [0, 0])).toBeFalse();
    expect(valid('skull-king', 2, [0, 0, 15], [0, 0])).toBeFalse();
    const eight = (won: number): Array<[number, number]> => [[won, won], ...Array.from({ length: 7 }, (): [number, number] => [0, 0])];
    expect(valid('skull-king', 10, ...eight(8))).toBeTrue();
    expect(valid('skull-king', 10, ...eight(9))).toBeFalse();
  });

  it('plays every round of the trick-taking games', () => {
    for (const [players, rounds] of [[3, 20], [4, 15], [5, 12], [6, 10]]) {
      expect(isRoundSheetComplete('wizard', Array(players).fill(0), rounds)).toBeTrue();
      expect(isRoundSheetComplete('wizard', Array(players).fill(0), rounds - 1)).toBeFalse();
    }
    expect(isRoundSheetComplete('skull-king', [0, 0], 10)).toBeTrue();
  });

  it('stores bids and tricks, and rejects scores that do not match them', () => {
    const rounds = [tricks('skull-king', 1, [1, 1, 10], [0, 0]), tricks('skull-king', 2, [0, 2], [1, 0, -10])];
    expect(fromStoredRounds(toStoredRounds(rounds), 2)).toEqual(rounds);
    expect(validRounds('skull-king', rounds, 2)).toBeTrue();
    expect(validRounds('skull-king', [{ ...rounds[0], scores: [31, 10] }], 2)).toBeFalse();
    expect(validRounds('skull-king', [round([30, 10], null)], 2)).toBeFalse();
    expect(validRounds('scattergories', [rounds[0]], 2)).toBeFalse();
  });

  it('rejects impossible rounds', () => {
    expect(validRounds('skyjo', [round([-17, 142])], 2)).toBeTrue();
    for (const invalid of [round([-18, 0]), round([143, 0]), round([1.5, 0]), round([1]), round([1, 2], null), round([1, 2], 2)]) {
      expect(validRounds('skyjo', [invalid], 2)).toBeFalse();
    }
    expect(validRounds('skyjo', [], 2)).toBeFalse();
    expect(validRounds('scattergories', [round([1, 2], null)], 2)).toBeTrue();
    expect(validRounds('scattergories', [round([-1, 2], null)], 2)).toBeFalse();
    expect(validRounds('scattergories', [round([1, 2], 0)], 2)).toBeFalse();
  });
});
