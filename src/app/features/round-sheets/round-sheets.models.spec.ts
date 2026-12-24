import {
  ROUND_SHEETS, RoundSheetSlug, SheetRound, completedPhases, dealRound, fromStoredRounds, isRoundSheetComplete, roundPoints, roundSheetWinner, roundTotals, toStoredRounds, trickRound, validRounds, validTricks,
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

  const played = (slug: RoundSheetSlug, ...scores: number[][]) => scores.map((entry) => round(entry, null)).map((entry) => {
    expect(validRounds(slug, [entry], entry.scores.length)).withContext(`${slug} ${entry.scores}`).toBeTrue();
    return entry;
  });

  it('gives everyone else 26 points when a player shoots the moon', () => {
    const rounds = played('hearts', [5, 8, 13, 0], [0, 26, 0, 0]);
    expect(roundTotals('hearts', rounds)).toEqual([31, 8, 39, 26]);
    expect(validRounds('hearts', [round([5, 8, 12, 0], null)], 4)).toBeFalse();
    expect(roundSheetWinner('hearts', [31, 8, 100, 26])).toBe(1);
    expect(isRoundSheetComplete('hearts', [31, 8, 99, 26], 4)).toBeFalse();
    expect(isRoundSheetComplete('hearts', [31, 8, 100, 26], 4)).toBeTrue();
  });

  it('moves Rummikub points from the losers to the winner', () => {
    expect(roundTotals('rummikub', played('rummikub', [0, 5, 16, 30]))).toEqual([51, -5, -16, -30]);
    // Nobody went out: the lowest rack gains the differences.
    expect(roundTotals('rummikub', played('rummikub', [12, 5, 8]))).toEqual([-7, 10, -3]);
    expect(validRounds('rummikub', [round([5, 5, 9], null)], 3)).toBeFalse();
  });

  it('ends 6 nimmt!, UNO and Qwirkle at their targets', () => {
    expect(isRoundSheetComplete('6-nimmt', [65, 20], 3)).toBeFalse();
    expect(isRoundSheetComplete('6-nimmt', [66, 20], 3)).toBeTrue();
    expect(roundSheetWinner('6-nimmt', [66, 20])).toBe(1);
    expect(roundSheetWinner('6-nimmt', [66, 20, 20])).toBeNull();
    expect(isRoundSheetComplete('uno', [499, 0], 3)).toBeFalse();
    expect(roundSheetWinner('uno', [500, 0])).toBe(0);
    expect(isRoundSheetComplete('qwirkle', [0, 0], 1)).toBeFalse();
    expect(validRounds('uno', Array.from({ length: 30 }, () => round([5, 0], null)), 2)).toBeTrue();
    expect(validRounds('uno', Array.from({ length: 31 }, () => round([5, 0], null)), 2)).toBeFalse();
  });

  it('wins Phase 10 with every phase before the lowest points', () => {
    const rounds = (...last: number[]) => Array.from({ length: 10 }, (_, index): SheetRound => ({
      scores: [20, 5, 0], ender: null, phases: index === 9 ? last : [1, 1, 1],
    }));
    const result = (entries: SheetRound[]) => {
      const phases = completedPhases('phase-10', entries);
      const totals = roundTotals('phase-10', entries);
      return [isRoundSheetComplete('phase-10', totals, entries.length, phases), roundSheetWinner('phase-10', totals, phases)];
    };
    expect(result(rounds(1, 0, 0))).toEqual([true, 0]);
    expect(result(rounds(1, 1, 0))).toEqual([true, 1]);
    expect(result(rounds(0, 0, 0))[0]).toBeFalse();
    expect(validRounds('phase-10', rounds(1, 0, 0), 3)).toBeTrue();
    expect(validRounds('phase-10', [...rounds(1, 0, 0), ...rounds(1, 0, 0)], 3)).toBeFalse();
    expect(validRounds('phase-10', [round([1, 2, 3], null)], 3)).toBeFalse();
    expect(fromStoredRounds(toStoredRounds(rounds(1, 0, 0)), 3)).toEqual(rounds(1, 0, 0));
  });

  const deal = (slug: 'tarot' | 'belote', count: number, ...values: number[]) => {
    const { deal: rules } = ROUND_SHEETS[slug];
    expect(rules!.valid(values, count)).withContext(String(values)).toBeTrue();
    return dealRound(rules!, values, count).scores;
  };

  // Taker, partner, contract, bouts, points, petit au bout, poignée and slam. The examples come from pagat.com.
  const tarots: Array<[string, number, number[], number[]]> = [
    ['a garde made by 15', 4, [1, 0, 1, 2, 56, 0, 0, 0], [240, -80, -80, -80]],
    ['a garde with the petit au bout', 4, [1, 0, 1, 3, 49, 1, 0, 0], [288, -96, -96, -96]],
    ['a garde lost by 1 with the petit to the defenders', 4, [1, 0, 1, 2, 40, 2, 0, 0], [-216, 72, 72, 72]],
    ['a garde made exactly with the petit lost', 4, [1, 0, 1, 2, 41, 2, 0, 0], [90, -30, -30, -30]],
    ['a garde with a poignée', 4, [1, 0, 1, 3, 40, 0, 1, 0], [234, -78, -78, -78]],
    ['a poignée for the defenders when the taker fails', 3, [2, 0, 0, 0, 50, 0, 2, 0], [61, -122, 61]],
    ['five players with a partner', 5, [1, 3, 1, 2, 56, 0, 0, 0], [160, -80, 80, -80, -80]],
    ['five players alone', 5, [1, 0, 1, 2, 56, 0, 0, 0], [320, -80, -80, -80, -80]],
    ['an announced slam', 3, [1, 0, 0, 3, 91, 0, 0, 2], [960, -480, -480]],
  ];
  for (const [name, count, values, expected] of tarots) {
    it(`scores ${name} in Tarot`, () => {
      const scores = deal('tarot', count, ...values);
      expect(scores).toEqual(expected);
      expect(scores.reduce((sum, score) => sum + score, 0)).toBe(0);
    });
  }

  it('scores Belote deals', () => {
    expect(deal('belote', 2, 1, 0, 82, 0)).toEqual([82, 80]);
    expect(deal('belote', 2, 1, 0, 81, 0)).toEqual([0, 162]);
    expect(deal('belote', 2, 1, 0, 81, 1)).toEqual([101, 81]);
    expect(deal('belote', 2, 1, 0, 90, 2)).toEqual([0, 182]);
    expect(deal('belote', 2, 1, 0, 60, 1)).toEqual([20, 162]);
    expect(deal('belote', 2, 2, 2, 0, 2)).toEqual([0, 270]);
    expect(deal('belote', 2, 2, 1, 0, 0)).toEqual([250, 0]);
  });

  it('only accepts possible deals with matching scores', () => {
    const tarot = ROUND_SHEETS.tarot.deal!;
    for (const values of [[0, 0, 1, 2, 56, 0, 0, 0], [1, 1, 1, 2, 56, 0, 0, 0], [1, 6, 1, 2, 56, 0, 0, 0], [1, 0, 1, 4, 56, 0, 0, 0], [1, 0, 1, 2, 92, 0, 0, 0], [1, 0, 1]]) {
      expect(tarot.valid(values, 5)).withContext(String(values)).toBeFalse();
    }
    expect(tarot.valid([1, 2, 1, 2, 56, 0, 0, 0], 4)).toBeFalse();
    expect(ROUND_SHEETS.belote.deal!.valid([1, 1, 90, 0], 2)).toBeFalse();
    const rounds = [dealRound(tarot, [1, 0, 1, 2, 56, 0, 0, 0], 4), dealRound(tarot, [4, 0, 0, 1, 20, 0, 0, 0], 4)];
    expect(validRounds('tarot', rounds, 4)).toBeTrue();
    expect(fromStoredRounds(toStoredRounds(rounds), 4)).toEqual(rounds);
    expect(validRounds('tarot', [{ ...rounds[0], scores: [241, -80, -80, -81] }], 4)).toBeFalse();
    expect(validRounds('tarot', [round([240, -80, -80, -80], null)], 4)).toBeFalse();
    expect(validRounds('uno', [rounds[1]], 4)).toBeFalse();
  });
});
