import { compareRoundSheets, isRoundSheetSlug } from '../../features/round-sheets/round-sheets.models';
import { SCORE_SHEETS, SUPREMACY, SavedScoreSheetGame, isScoreSheetSlug } from '../../features/score-sheets/score-sheets.models';
import { isForfeited } from '../games/forfeits';
import { gameTotals } from '../games/game-outcome';
import { GameSlug, PlayedGame, SavedGame } from '../games/game-records.service';

export const STARTING_RATING = 1000;
const K_FACTOR = 32;

export interface PlayerRatings {
  overall: number;
  games: Partial<Record<GameSlug, number>>;
}

function tieBreak(game: PlayedGame, left: number, right: number): number {
  switch (game.gameSlug) {
    case 'lost-cities':
    case 'skyjo':
    case 'scattergories':
    case 'flip-7':
    case 'skull-king':
    case 'wizard':
    case '6-nimmt':
    case 'hearts':
    case 'uno':
    case 'rummikub':
    case 'qwirkle':
    case 'phase-10':
    case 'tarot':
    case 'belote':
      return 0;
    case 'sea-salt-paper': {
      const last = game.roundScores.at(-1);
      if (!last || !Number.isFinite(last[left]) || !Number.isFinite(last[right])) {
        throw new Error('Missing Sea Salt & Paper tie-break scores.');
      }
      return last[left] - last[right];
    }
    case 'castle-combo':
      return game.scores[left].gold - game.scores[right].gold;
    case 'concordia': {
      const count = game.playerNames.length;
      return (game.praefectusHolder - right + count) % count
        - (game.praefectusHolder - left + count) % count;
    }
    case 'castles-of-burgundy': {
      const a = game.scores[left];
      const b = game.scores[right];
      if (a.emptySpaces === null || b.emptySpaces === null || a.finalTurnOrder === null || b.finalTurnOrder === null) {
        throw new Error('Missing Castles of Burgundy tie-break scores.');
      }
      return b.emptySpaces - a.emptySpaces || a.finalTurnOrder - b.finalTurnOrder;
    }
    case 'dominion': {
      const a = game.turns[left];
      const b = game.turns[right];
      return a === null || b === null ? 0 : b - a;
    }
    default:
      return game.scores[left].tieBreak - game.scores[right].tieBreak;
  }
}

/** Positive when the first of two players did better, and 0 when they are tied. */
function compare(game: SavedGame, totals: number[], left: number, right: number): number {
  if (isForfeited(game)) return game.places[right] - game.places[left];
  const outright = isScoreSheetSlug(game.gameSlug) && (SCORE_SHEETS[game.gameSlug].suddenVictory
    || (SCORE_SHEETS[game.gameSlug].supremacy && (game as SavedScoreSheetGame).scores.some((score) => score.tieBreak >= SUPREMACY)));
  const lead = outright ? 0 : isRoundSheetSlug(game.gameSlug)
    ? compareRoundSheets(game.gameSlug, totals, 'phases' in game ? game.phases : undefined, left, right) : totals[left] - totals[right];
  return lead || tieBreak(game, left, right);
}

function applyGame(
  game: SavedGame,
  totals: number[],
  ratings: Map<string, number>,
): void {
  const ids = game.playerIds ?? [];
  const updates = new Map<string, number>();
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    if (!id) continue;
    const rating = ratings.get(id) ?? STARTING_RATING;
    let change = 0;
    for (let j = 0; j < ids.length; j++) {
      if (i === j) continue;
      const opponent = ids[j] ? (ratings.get(ids[j]!) ?? STARTING_RATING) : STARTING_RATING;
      const difference = totals[i] - totals[j];
      const comparison = compare(game, totals, i, j);
      if (!Number.isFinite(comparison)) throw new Error(`Invalid saved game tie-break: ${game.id}`);
      const result = Math.sign(comparison);
      const actual = (result + 1) / 2;
      const expected = 1 / (1 + 10 ** ((opponent - rating) / 400));
      // The scores of someone who gave up are not final, so only the result counts.
      const gaveUp = isForfeited(game) && (game.forfeited.includes(i) || game.forfeited.includes(j));
      const margin = gaveUp ? 0 : Math.min(1, Math.abs(difference) / Math.max(1, Math.abs(totals[i]), Math.abs(totals[j])));
      change += K_FACTOR * (1 + margin) * (actual - expected);
    }
    updates.set(id, rating + change / (ids.length - 1));
  }
  updates.forEach((rating, id) => ratings.set(id, rating));
}

export function calculatePlayerRatings(games: SavedGame[]): Map<string, PlayerRatings> {
  const overall = new Map<string, number>();
  const perGame = new Map<GameSlug, Map<string, number>>();
  const chronological = [...games].sort((a, b) =>
    a.completedAt.getTime() - b.completedAt.getTime() || a.id.localeCompare(b.id));

  for (const game of chronological) {
    const ids = game.playerIds;
    if (!ids?.some(Boolean) || game.playerNames.length < 2) continue;
    const totals = gameTotals(game).map((total) => total ?? (isForfeited(game) ? 0 : NaN));
    const linked = ids.filter((id): id is string => !!id);
    if (ids.length !== game.playerNames.length || new Set(linked).size !== linked.length
      || totals.length !== ids.length || !totals.every(Number.isFinite)) {
      throw new Error(`Invalid saved game results: ${game.id}`);
    }
    const gameRatings = perGame.get(game.gameSlug) ?? new Map<string, number>();
    applyGame(game, totals, overall);
    applyGame(game, totals, gameRatings);
    perGame.set(game.gameSlug, gameRatings);
  }

  const result = new Map<string, PlayerRatings>();
  overall.forEach((rating, id) => result.set(id, { overall: rating, games: {} }));
  perGame.forEach((ratings, slug) => ratings.forEach((rating, id) => {
    result.get(id)!.games[slug] = rating;
  }));
  return result;
}
