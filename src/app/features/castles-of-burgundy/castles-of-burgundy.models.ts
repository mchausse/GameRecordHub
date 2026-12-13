export type BurgundyPlayerCount = 2 | 3 | 4;
export interface BurgundyFinalScore {
  unsoldGoods: number;
  silverlings: number;
  workers: number;
  knowledge15SoldTypes: number;
  knowledge16To23Buildings: number;
  knowledge24AnimalTypes: number;
  knowledge25SoldTiles: number;
  knowledge26Bonuses: number;
}

export interface BurgundyResult {
  total: number;
  emptySpaces: number;
  finalTurnOrder: number;
}

export interface BurgundyPlayer {
  name: string;
  playerId: string | null;
  running: number;
  finalScore: BurgundyFinalScore;
  emptySpaces: number | null;
  finalTurnOrder: number | null;
}

export interface BurgundyDraft {
  players: BurgundyPlayer[];
  revision: number;
}

export interface SavedBurgundyGame {
  id: string;
  ownerUid: string;
  gameSlug: 'castles-of-burgundy';
  playerNames: string[];
  playerIds: Array<string | null>;
  scores: BurgundyPlayer[];
  totals: number[];
  winnerIndex: number;
  winnerName: string;
  winnerPlayerId: string | null;
  createdAt: Date;
  completedAt: Date;
}

export function emptyBurgundyPlayer(index: number): BurgundyPlayer {
  return {
    name: `Player ${index + 1}`, playerId: null, running: 0,
    finalScore: {
      unsoldGoods: 0, silverlings: 0, workers: 0, knowledge15SoldTypes: 0,
      knowledge16To23Buildings: 0, knowledge24AnimalTypes: 0,
      knowledge25SoldTiles: 0, knowledge26Bonuses: 0,
    },
    emptySpaces: null, finalTurnOrder: null,
  };
}

export function burgundyTotal(player: BurgundyPlayer): number {
  if (!integerInRange(player.running, 0, 9000)) throw new Error('Invalid running score.');
  return player.running + burgundyFinalPoints(player.finalScore);
}

export function burgundyResults(players: BurgundyPlayer[]): BurgundyResult[] {
  return players.map((player) => {
    if (player.emptySpaces === null || player.finalTurnOrder === null) {
      throw new Error('Enter empty spaces and final turn order for every player.');
    }
    return {
      total: burgundyTotal(player),
      emptySpaces: player.emptySpaces,
      finalTurnOrder: player.finalTurnOrder,
    };
  });
}

function integerInRange(value: number, min: number, max: number): boolean {
  return Number.isInteger(value) && value >= min && value <= max;
}

export function burgundyFinalPoints(score: BurgundyFinalScore): number {
  const counts = [
    [score.unsoldGoods, 42], [score.silverlings, 999], [score.workers, 999],
    [score.knowledge15SoldTypes, 6], [score.knowledge16To23Buildings, 12],
    [score.knowledge24AnimalTypes, 4], [score.knowledge25SoldTiles, 42],
    [score.knowledge26Bonuses, 6],
  ];
  if (counts.some(([value, max]) => !integerInRange(value, 0, max))) {
    throw new Error('Invalid Castles of Burgundy final score.');
  }
  return score.unsoldGoods + score.silverlings + Math.floor(score.workers / 2)
    + score.knowledge15SoldTypes * 3 + score.knowledge16To23Buildings * 4
    + score.knowledge24AnimalTypes * 4 + score.knowledge25SoldTiles + score.knowledge26Bonuses * 2;
}

export function determineBurgundyWinner(results: BurgundyResult[]): number {
  if (!integerInRange(results.length, 2, 4)
    || results.some((result) => !integerInRange(result.total, 0, 11000)
      || !integerInRange(result.emptySpaces, 0, 37)
      || !integerInRange(result.finalTurnOrder, 1, results.length))
    || new Set(results.map((result) => result.finalTurnOrder)).size !== results.length) {
    throw new Error('Invalid Castles of Burgundy results.');
  }
  return results.reduce((winner, result, index) => {
    const best = results[winner];
    return result.total > best.total
      || (result.total === best.total && result.emptySpaces < best.emptySpaces)
      || (result.total === best.total && result.emptySpaces === best.emptySpaces
        && result.finalTurnOrder > best.finalTurnOrder)
      ? index : winner;
  }, 0);
}
