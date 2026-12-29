import { SavedGame } from '../games/game-records.service';
import { calculatePlayerRatings, STARTING_RATING } from './player-ratings';

describe('player Elo ratings', () => {
  function game(overrides: object = {}): SavedGame {
    return {
      id: 'a', gameSlug: 'lost-cities', playerNames: ['A', 'B'], playerIds: ['a', 'b'],
      totals: { player1: 100, player2: 80 }, completedAt: new Date('2025-01-01'),
      ...overrides,
    } as SavedGame;
  }

  it('uses the score margin, conserves rating between linked players and handles negative scores', () => {
    const close = calculatePlayerRatings([game()]);
    const large = calculatePlayerRatings([game({ totals: { player1: 100, player2: -100 } })]);
    expect(close.get('a')!.overall).toBeCloseTo(1019.2);
    expect(close.get('a')!.overall + close.get('b')!.overall).toBeCloseTo(2000);
    expect(large.get('a')!.overall).toBe(1032);
    expect(large.get('b')!.overall).toBe(968);
  });

  it('averages pairwise results for every supported multiplayer count', () => {
    for (const count of [2, 3, 4, 5]) {
      const ids = Array.from({ length: count }, (_, i) => String(i));
      const scores = ids.map((_, i) => 100 - i * 10);
      const ratings = calculatePlayerRatings([game({
        gameSlug: 'wingspan', playerNames: ids, playerIds: ids, totals: scores,
        scores: ids.map(() => ({ tieBreak: 0 })),
      })]);
      expect(ratings.size).withContext(`${count} players`).toBe(count);
      expect(ratings.get('0')!.overall).withContext(`${count} players`).toBeGreaterThan(STARTING_RATING);
      expect(ratings.get(String(count - 1))!.overall).withContext(`${count} players`).toBeLessThan(STARTING_RATING);
      expect([...ratings.values()].reduce((sum, item) => sum + item.overall, 0)).toBeCloseTo(count * 1000);
    }
  });

  it('rates guests at the starting rating each time and ignores solo and unlinked historical games', () => {
    const games = [
      game({ id: 'first', playerIds: ['a', null] }),
      game({ id: 'second', playerIds: ['a', null], completedAt: new Date('2025-01-02') }),
      game({ id: 'solo', gameSlug: 'wingspan', playerNames: ['a'], playerIds: ['a'], totals: [100] }),
      game({ id: 'old', playerIds: undefined }),
    ];
    const ratings = calculatePlayerRatings(games);
    const first = calculatePlayerRatings([games[0]]).get('a')!.overall;
    expect(ratings.size).toBe(1);
    expect(ratings.get('a')!.overall).toBeGreaterThan(first);
    expect(ratings.get('a')!.overall).toBeLessThan(first + 19.2);
    expect(ratings.get('a')!.games.wingspan).toBeUndefined();
  });

  it('replays chronologically and keeps independent overall and game ratings', () => {
    const first = game({ id: '1' });
    const second = game({
      id: '2', gameSlug: 'castle-combo', totals: [20, 40],
      scores: [{ gold: 0 }, { gold: 0 }], completedAt: new Date('2025-01-02'),
    });
    const forward = calculatePlayerRatings([first, second]);
    const reverse = calculatePlayerRatings([second, first]);
    expect(forward).toEqual(reverse);
    expect(forward.get('a')!.games['lost-cities']).toBeCloseTo(1019.2);
    expect(forward.get('a')!.games['castle-combo']).toBeCloseTo(976);
    expect(forward.get('a')!.overall).not.toBeCloseTo(976);
    expect(calculatePlayerRatings([second]).get('a')!.overall).toBeCloseTo(976);
    const sameTime = { ...second, completedAt: first.completedAt };
    expect(calculatePlayerRatings([sameTime, first])).toEqual(calculatePlayerRatings([first, sameTime]));
  });

  it('treats a score and tie-break draw as a draw and ignores solo Castle Combo', () => {
    const draw = game({ gameSlug: 'castle-combo', totals: [10, 10], scores: [{ gold: 2 }, { gold: 2 }] });
    const solo = game({ gameSlug: 'castle-combo', playerNames: ['A'], playerIds: ['a'], totals: [10] });
    expect(calculatePlayerRatings([draw]).get('a')!.overall).toBe(1000);
    expect(calculatePlayerRatings([solo]).size).toBe(0);
  });

  it('uses each game’s tie-break, including ties between non-winning players', () => {
    const examples: Array<{ slug: string; extra: object }> = [
      { slug: 'lost-cities', extra: { totals: { player1: 50, player2: 50 } } },
      { slug: 'sea-salt-paper', extra: { totals: [50, 50], roundScores: [[3, 2]] } },
      { slug: 'castle-combo', extra: { totals: [50, 50], scores: [{ gold: 3 }, { gold: 2 }] } },
      { slug: 'concordia', extra: { totals: [50, 50], praefectusHolder: 0 } },
      { slug: 'castles-of-burgundy', extra: { totals: [50, 50], scores: [
        { emptySpaces: 1, finalTurnOrder: 1 }, { emptySpaces: 2, finalTurnOrder: 2 },
      ] } },
      { slug: 'dominion', extra: { totals: [50, 50], turns: [10, 11] } },
      ...['azul', 'harmonies', 'wingspan', 'clank-catacombs'].map((slug) => ({
        slug, extra: { totals: [50, 50], scores: [{ tieBreak: 3 }, { tieBreak: 2 }] },
      })),
    ];
    for (const example of examples) {
      const ratings = calculatePlayerRatings([game({ gameSlug: example.slug, ...example.extra })]);
      expect(ratings.get('a')!.overall).withContext(example.slug)
        .toBe(example.slug === 'lost-cities' ? 1000 : 1016);
    }
    const multiplayer = game({
      gameSlug: 'castle-combo', playerNames: ['A', 'B', 'C'], playerIds: ['a', 'b', 'c'],
      totals: [100, 50, 50], scores: [{ gold: 0 }, { gold: 3 }, { gold: 2 }],
    });
    const ratings = calculatePlayerRatings([multiplayer]);
    expect(ratings.get('b')!.overall).toBeGreaterThan(ratings.get('c')!.overall);
  });

  it('rates the lowest Skyjo total and the Zenith victory as wins', () => {
    const skyjo = calculatePlayerRatings([game({ gameSlug: 'skyjo', totals: [40, 104] })]);
    expect(skyjo.get('a')!.overall).toBeGreaterThan(1000);
    const zenith = calculatePlayerRatings([game({ gameSlug: 'zenith', totals: [3, 4], scores: [{ tieBreak: 1 }, { tieBreak: 0 }] })]);
    expect(zenith.get('a')!.overall).toBeGreaterThan(1000);
    const duel = calculatePlayerRatings([game({ gameSlug: '7-wonders-duel', totals: [0, 40], scores: [{ tieBreak: 1000 }, { tieBreak: 20 }] })]);
    expect(duel.get('a')!.overall).toBeGreaterThan(1000);
    const points = calculatePlayerRatings([game({ gameSlug: '7-wonders-duel', totals: [50, 40], scores: [{ tieBreak: 5 }, { tieBreak: 20 }] })]);
    expect(points.get('a')!.overall).toBeGreaterThan(1000);
    expect(calculatePlayerRatings([game({ gameSlug: 'scattergories', totals: [9, 9] })]).get('a')!.overall).toBe(1000);
  });

  it('rejects invalid linked game results instead of generating misleading ratings', () => {
    expect(() => calculatePlayerRatings([game({ totals: { player1: 10, player2: NaN } })])).toThrow();
    expect(() => calculatePlayerRatings([game({ playerIds: ['a', 'a'] })])).toThrow();
    expect(() => calculatePlayerRatings([game({
      gameSlug: 'castle-combo', totals: [10, 10], scores: [{}, {}],
    })])).toThrow();
  });

  it('rejects saved games whose tie-break scores are missing', () => {
    const tied = { totals: [10, 10] };
    expect(() => calculatePlayerRatings([game({ ...tied, gameSlug: 'sea-salt-paper', roundScores: [] })]))
      .toThrowError('Missing Sea Salt & Paper tie-break scores.');
    expect(() => calculatePlayerRatings([game({
      ...tied, gameSlug: 'castles-of-burgundy',
      scores: [{ emptySpaces: null, finalTurnOrder: 1 }, { emptySpaces: 0, finalTurnOrder: 2 }],
    })])).toThrowError('Missing Castles of Burgundy tie-break scores.');
    expect(() => calculatePlayerRatings([game({ ...tied, gameSlug: 'wingspan', scores: [{ tieBreak: Number.NaN }, { tieBreak: 0 }] })]))
      .toThrowError('Invalid saved game tie-break: a');
  });

  it('counts a forfeit as a loss without weighing scores that are not final', () => {
    const forfeit = (overrides: object) => calculatePlayerRatings([game({
      gameSlug: 'skyjo', forfeited: [0], places: [2, 1], totals: [null, 90], ...overrides,
    })]);
    expect(forfeit({}).get('a')!.overall).toBe(984);
    expect(forfeit({}).get('b')!.games.skyjo).toBe(1016);
    expect(forfeit({ totals: [500, 0] })).toEqual(forfeit({}));
    const three = forfeit({ playerNames: ['A', 'B', 'C'], playerIds: ['a', 'b', 'c'], forfeited: [2], places: [2, 1, 3], totals: [100, 80, 0] });
    expect(three.get('b')!.overall).toBeGreaterThan(1000);
    expect(three.get('c')!.overall).toBe(984);
    const both = forfeit({ playerNames: ['A', 'B', 'C'], playerIds: ['a', 'b', 'c'], forfeited: [0, 2], places: [2, 1, 2], totals: [9, null, 0] });
    expect(both.get('a')).toEqual(both.get('c'));
  });
});
