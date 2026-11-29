import {
  castleComboTotal,
  determineCastleComboWinner,
  emptyCastleComboScore,
} from './castle-combo.models';

describe('Castle Combo scoring', () => {
  it('creates a complete empty 3x3 grid', () => {
    expect(emptyCastleComboScore()).toEqual({
      cardScores: [0, 0, 0, 0, 0, 0, 0, 0, 0],
      keys: 0,
      gold: 0,
    });
  });

  it('sums all card points and one point per key', () => {
    const score = emptyCastleComboScore();
    score.cardScores = [2, 3, 4, 5, 6, 7, 8, 9, 10];
    score.keys = 3;

    expect(castleComboTotal(score)).toBe(57);
  });

  it('uses leftover gold as the tiebreaker and preserves remaining ties', () => {
    const first = emptyCastleComboScore();
    const second = emptyCastleComboScore();
    first.cardScores[0] = 10;
    second.cardScores[0] = 10;
    first.gold = 4;
    second.gold = 3;
    expect(determineCastleComboWinner([first, second])).toBe(0);

    second.gold = 4;
    expect(determineCastleComboWinner([first, second])).toBeNull();
  });
});
