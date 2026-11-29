export interface CastleComboPlayerScore {
  cardScores: number[];
  keys: number;
  gold: number;
}

export interface SavedCastleComboGame {
  id: string;
  ownerUid: string;
  gameSlug: 'castle-combo';
  playerNames: string[];
  playerIds: Array<string | null>;
  scores: CastleComboPlayerScore[];
  totals: number[];
  winnerName: string;
  winnerPlayerId: string | null;
  completedAt: Date;
  createdAt: Date;
}

export type CastleComboStoredPlayerScore = {
  cardScores: number[];
  keys: number;
  gold: number;
};

export function emptyCastleComboScore(): CastleComboPlayerScore {
  return {
    cardScores: Array.from({ length: 9 }, () => 0),
    keys: 0,
    gold: 0,
  };
}

export function castleComboTotal(score: CastleComboPlayerScore): number {
  return score.cardScores.reduce((total, cardScore) => total + cardScore, 0) + score.keys;
}

export function determineCastleComboWinner(scores: CastleComboPlayerScore[]): number | null {
  const totals = scores.map(castleComboTotal);
  const highestTotal = Math.max(...totals);
  const scoreLeaders = totals
    .map((_, index) => index)
    .filter((index) => totals[index] === highestTotal);
  if (scoreLeaders.length === 1) return scoreLeaders[0];

  const highestGold = Math.max(...scoreLeaders.map((index) => scores[index].gold));
  const goldLeaders = scoreLeaders.filter((index) => scores[index].gold === highestGold);
  return goldLeaders.length === 1 ? goldLeaders[0] : null;
}
