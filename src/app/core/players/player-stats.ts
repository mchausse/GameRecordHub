import { isScoreSheetSlug } from '../../features/score-sheets/score-sheets.models';
import { SavedGame } from '../games/game-records.service';
import { PlayerStats } from './player.models';

export function statsForPlayer(playerId: string, games: SavedGame[]): PlayerStats {
  const playerGames = games.filter((game) => game.playerIds?.includes(playerId));
  const gamesPlayed = playerGames.length;
  const competitiveGames = playerGames.filter((game) =>
    !(isScoreSheetSlug(game.gameSlug) && game.playerNames.length === 1));
  const gamesWon = competitiveGames.filter((game) => game.winnerPlayerId === playerId).length;
  return {
    gamesPlayed,
    gamesWon,
    winRate: competitiveGames.length === 0 ? 0 : Math.round((gamesWon / competitiveGames.length) * 100),
  };
}

export function gamesForPlayer(playerId: string, games: SavedGame[]): SavedGame[] {
  return games.filter((game) => game.playerIds?.includes(playerId));
}
