import type { SavedGame } from './game-records.service';

type WithoutScores<T> = T extends unknown ? Omit<T, 'scores' | 'roundScores'> : never;

/** The part of a saved game stored in its own document, without each player's score sheet. */
export type GameSummary = WithoutScores<SavedGame>;

export interface GameOutcome {
  /** Translation key. `won` takes the winner's name. */
  key: 'Solo score' | 'Match tied' | '{{name}} won';
  name: string;
}

export function gameTotals(game: GameSummary): number[] {
  return game.gameSlug === 'lost-cities' ? [game.totals.player1, game.totals.player2] : game.totals;
}

function isTied(game: GameSummary): boolean {
  switch (game.gameSlug) {
    case 'azul':
    case 'harmonies':
    case 'wingspan':
    case 'clank-catacombs':
      return game.winnerIndex === null;
    case 'dominion':
      return game.tied;
    case 'concordia':
    case 'castles-of-burgundy':
      return false;
    default:
      // Older games only record a tie in the winner's name.
      return game.winnerName === 'Tie';
  }
}

export function gameOutcome(game: GameSummary): GameOutcome {
  const solo = (game.gameSlug === 'harmonies' || game.gameSlug === 'wingspan') && game.playerNames.length === 1;
  return { key: solo ? 'Solo score' : isTied(game) ? 'Match tied' : '{{name}} won', name: game.winnerName };
}
