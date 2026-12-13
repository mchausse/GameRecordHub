import { DominionScore, determineDominionWinner, dominionTotal, emptyDominionScore, isValidDominionScore } from './dominion.models';

describe('Dominion scoring', () => {
  const score = (values: Partial<DominionScore> = {}): DominionScore => ({
    estates: 0, duchies: 0, provinces: 0, curses: 0, gardens: 0, deckSize: 0, adjustment: 0, turns: null, ...values,
  });

  it('scores each base card and a signed expansion adjustment', () => {
    expect(dominionTotal(score({ estates: 3, duchies: 2, provinces: 4, curses: 5, adjustment: -7 }))).toBe(21);
    expect(dominionTotal(score({ curses: 5, adjustment: -3 }))).toBe(-8);
  });

  for (const [deckSize, expected] of [[9, 0], [10, 2], [19, 2], [20, 4], [29, 4], [30, 6]]) {
    it(`scores two Gardens with ${deckSize} cards`, () => {
      expect(dominionTotal(score({ gardens: 2, deckSize }))).toBe(expected);
    });
  }

  for (const count of [2, 3, 4]) {
    it(`resolves higher scores and the fewest turns for ${count} players`, () => {
      const players = Array.from({ length: count }, () => score({ estates: 6, turns: 12 }));
      players[count - 1].estates = 7;
      expect(determineDominionWinner(players)).toEqual({ winnerIndex: count - 1, tied: false });
      players[count - 1].estates = 6;
      players[count - 1].turns = 11;
      expect(determineDominionWinner(players)).toEqual({ winnerIndex: count - 1, tied: false });
      players[count - 1].turns = 12;
      expect(determineDominionWinner(players)).toEqual({ winnerIndex: 0, tied: true });
      players[0].turns = null;
      expect(determineDominionWinner(players)).toBeNull();
    });
  }

  it('only requires turns from tied score leaders', () => {
    expect(determineDominionWinner([
      score({ estates: 4, turns: 10 }), score({ estates: 4, turns: 11 }), score({ estates: 3 }),
    ])).toEqual({ winnerIndex: 0, tied: false });
  });

  it('validates integers, bounds, optional turns, and the total cards when Gardens are present', () => {
    expect(isValidDominionScore(emptyDominionScore())).toBeTrue();
    expect(isValidDominionScore({ ...score(), estates: null })).toBeFalse();
    expect(isValidDominionScore(score({ estates: -1 }))).toBeFalse();
    expect(isValidDominionScore(score({ estates: 0.5 }))).toBeFalse();
    expect(isValidDominionScore(score({ adjustment: -10000 }))).toBeFalse();
    expect(isValidDominionScore(score({ turns: 0 }))).toBeFalse();
    expect(isValidDominionScore(score({ gardens: 1, estates: 3, deckSize: 3 }))).toBeFalse();
    expect(isValidDominionScore(score({ gardens: 1, estates: 3, deckSize: 4 }))).toBeTrue();
  });
});
