import { gameOutcome, GameSummary, gameTotals } from './game-outcome';

describe('game outcome', () => {
  const game = (data: object) => ({
    gameSlug: 'azul', playerNames: ['Ada', 'Grace'], totals: [20, 10], winnerIndex: 0, winnerName: 'Ada', ...data,
  }) as unknown as GameSummary;

  it('names the winner', () => {
    expect(gameOutcome(game({}))).toEqual({ key: '{{name}} won', name: 'Ada' });
  });

  it('reports a tie', () => {
    expect(gameOutcome(game({ totals: [10, 10], winnerIndex: null, winnerName: 'Tie' })).key).toBe('Match tied');
    expect(gameOutcome(game({ gameSlug: 'dominion', tied: true, winnerName: 'Ada & Grace' })).key).toBe('Match tied');
  });

  it('does not mistake a winner named "Tie" for a tie', () => {
    expect(gameOutcome(game({ playerNames: ['Tie', 'Grace'], winnerName: 'Tie' }))).toEqual({ key: '{{name}} won', name: 'Tie' });
  });

  it('reports a solo score instead of a win', () => {
    for (const gameSlug of ['harmonies', 'wingspan', 'its-a-wonderful-world', 'dice-hospital', 'ark-nova']) {
      expect(gameOutcome(game({ gameSlug, playerNames: ['Ada'], totals: [20] })).key).toBe('Solo score');
      expect(gameOutcome(game({ gameSlug })).key).toBe('{{name}} won');
    }
  });

  it('reads totals from both saved formats, including negative scores', () => {
    expect(gameTotals(game({ gameSlug: 'lost-cities', totals: { player1: -5, player2: 12 } }))).toEqual([-5, 12]);
    for (const totals of [[1], [1, 2], [1, 2, 3], [1, 2, 3, 4], [1, 2, 3, 4, 5]]) {
      expect(gameTotals(game({ totals }))).toEqual(totals);
    }
  });

  it('reads games in which someone gave up', () => {
    const forfeit = game({ gameSlug: 'lost-cities', forfeited: [0], places: [2, 1], totals: [null, 12], winnerIndex: 1, winnerName: 'Grace' });
    expect(gameOutcome(forfeit)).toEqual({ key: '{{name}} won', name: 'Grace' });
    expect(gameTotals(forfeit)).toEqual([null, 12]);
    expect(gameOutcome(game({ gameSlug: 'dominion', forfeited: [2], winnerIndex: null, winnerName: 'Tie' })).key).toBe('Match tied');
  });
});
