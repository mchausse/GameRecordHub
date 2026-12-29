import { isScoreSheetSlug } from '../../features/score-sheets/score-sheets.models';
import { isForfeited } from './forfeits';
import type { SavedGame } from './game-records.service';

type WithoutScores<T> = T extends unknown ? Omit<T, 'scores' | 'roundScores'> : never;

/** The part of a saved game stored in its own document, without each player's score sheet. */
export type GameSummary = WithoutScores<SavedGame>;

export interface GameOutcome {
  /** Translation key. `won` takes the winner's name. */
  key: 'Solo score' | 'Match tied' | '{{name}} won';
  name: string;
}

/** A total is null when a player gave up before their entries were complete. */
export function gameTotals(game: GameSummary): Array<number | null> {
  if (isForfeited(game)) return game.totals;
  return game.gameSlug === 'lost-cities' ? [game.totals.player1, game.totals.player2] : game.totals;
}

function isTied(game: GameSummary): boolean {
  if (isForfeited(game)) return game.winnerIndex === null;
  // Newer games record the winner's seat, so a player named "Tie" is not mistaken for one.
  if ('winnerIndex' in game && game.gameSlug !== 'dominion') return game.winnerIndex === null;
  switch (game.gameSlug) {
    case 'dominion':
      return game.tied;
    default:
      // Older games only record a tie in the winner's name.
      return game.winnerName === 'Tie';
  }
}

export function gameOutcome(game: GameSummary): GameOutcome {
  const solo = isScoreSheetSlug(game.gameSlug) && game.playerNames.length === 1;
  return { key: solo ? 'Solo score' : isTied(game) ? 'Match tied' : '{{name}} won', name: game.winnerName };
}
