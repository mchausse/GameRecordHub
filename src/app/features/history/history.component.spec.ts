import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { GameRecordsService, SavedGame } from '../../core/games/game-records.service';
import { HistoryComponent } from './history.component';

describe('HistoryComponent', () => {
  let records: jasmine.SpyObj<GameRecordsService>;

  beforeEach(async () => {
    records = jasmine.createSpyObj<GameRecordsService>('GameRecordsService', ['history']);
    records.history.and.resolveTo([]);
    await TestBed.configureTestingModule({
      imports: [HistoryComponent],
      providers: [provideRouter([]), { provide: GameRecordsService, useValue: records }],
    }).compileComponents();
  });

  it('loads an empty history', async () => {
    const fixture = TestBed.createComponent(HistoryComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.componentInstance.loading()).toBeFalse();
    expect(fixture.componentInstance.games()).toEqual([]);
    expect(fixture.nativeElement.querySelector('.empty')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.heading').textContent).not.toContain('Firestore');
    expect(fixture.nativeElement.querySelectorAll('.heading p').length).toBe(0);
  });

  it('labels Castle Combo games', () => {
    const component = TestBed.createComponent(HistoryComponent).componentInstance;
    const castle = {
      gameSlug: 'castle-combo',
      totals: [42, 38],
    } as unknown as SavedGame;

    expect(component.gameLabel(castle)).toBe('Castle Combo');
  });

  it('labels Concordia games', () => {
    const component = TestBed.createComponent(HistoryComponent).componentInstance;
    const game = { gameSlug: 'concordia', totals: [10, 20, 30, 40, 50] } as SavedGame;
    expect(component.gameLabel(game)).toBe('Concordia');
  });

  it('labels Castles of Burgundy games', () => {
    const component = TestBed.createComponent(HistoryComponent).componentInstance;
    const game = { gameSlug: 'castles-of-burgundy', totals: [110, 125] } as SavedGame;
    expect(component.gameLabel(game)).toBe('The Castles of Burgundy');
  });

  it('reports history loading failures', async () => {
    records.history.and.rejectWith(new Error('failed'));
    const fixture = TestBed.createComponent(HistoryComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.componentInstance.error()).toContain('Unable to load');
    expect(fixture.componentInstance.loading()).toBeFalse();
    expect(fixture.nativeElement.querySelector('.state.error')).not.toBeNull();
  });

  it('renders loaded games', async () => {
    records.history.and.resolveTo([{
      id: 'game-id',
      gameSlug: 'lost-cities',
      expeditionCount: 6,
      playerNames: ['Ada', 'Grace'],
      roundScores: [
        { player1: 10, player2: 2 },
        { player1: 0, player2: 0 },
        { player1: 0, player2: 0 },
      ],
      totals: { player1: 10, player2: 2 },
      winnerName: 'Ada',
      ownerUid: 'user-1',
      completedAt: new Date(),
      createdAt: new Date(),
    }]);
    const fixture = TestBed.createComponent(HistoryComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.tag').textContent).toContain('6 expeditions');
    expect(fixture.nativeElement.querySelector('.history-card').getAttribute('href')).toBe('/history/game-id');
  });

  it('renders score-sheet winners named Tie and solo results correctly', async () => {
    const base = {
      ownerUid: 'owner', gameSlug: 'wingspan' as const, playerIds: [null, null],
      scores: [{ values: [1, 0, 0, 0, 0, 0], tieBreak: 0 }, { values: [0, 0, 0, 0, 0, 0], tieBreak: 0 }],
      totals: [1, 0], leaderIndex: 0, winnerIndex: 0, winnerName: 'Tie', winnerPlayerId: null,
      completedAt: new Date(), createdAt: new Date(),
    };
    records.history.and.resolveTo([
      { ...base, id: 'win', playerNames: ['Tie', 'Solo'] },
      { ...base, id: 'solo', playerNames: ['Solo'], playerIds: [null], scores: [base.scores[0]], totals: [1], winnerIndex: null, winnerName: 'Solo' },
    ]);
    const fixture = TestBed.createComponent(HistoryComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const cards: NodeListOf<HTMLElement> = fixture.nativeElement.querySelectorAll('.history-card');
    expect(cards[0].textContent).toContain('Tie won');
    expect(cards[1].textContent).toContain('Solo score');
  });

  for (const [gameSlug, label] of [
    ['dominion', 'Dominion'], ['azul', 'Azul'], ['clank-catacombs', 'Clank! Catacombs'],
    ['harmonies', 'Harmonies'], ['wingspan', 'Wingspan'], ['sea-salt-paper', 'Sea Salt & Paper'],
  ]) {
    it(`labels ${label} games`, () => {
      const component = TestBed.createComponent(HistoryComponent).componentInstance;
      expect(component.gameLabel({ gameSlug } as SavedGame)).toBe(label);
    });
  }

  it('labels older Lost Cities games saved without an expedition count', () => {
    const component = TestBed.createComponent(HistoryComponent).componentInstance;
    expect(component.gameLabel({ gameSlug: 'lost-cities' } as SavedGame)).toBe('Lost Cities · 5 expeditions');
  });

  it('groups games by day, names each score, and filters by saved player', async () => {
    const game = (id: string, day: number, playerNames: string[], playerIds?: Array<string | null>) => ({
      id, gameSlug: 'castle-combo', ownerUid: 'owner', playerNames, playerIds, scores: [], totals: [42, 38],
      winnerName: playerNames[0], winnerPlayerId: null,
      completedAt: new Date(2026, 0, day, 20), createdAt: new Date(2026, 0, day, 20),
    }) as unknown as SavedGame;
    records.history.and.resolveTo([
      game('c', 9, ['Ada L.', 'Player 2'], ['ada', null]),
      game('b', 9, ['Grace', 'Ada'], ['grace', 'ada']),
      game('a', 3, ['Player 1', 'Player 2']),
    ]);
    const fixture = TestBed.createComponent(HistoryComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const links = () => Array.from(element.querySelectorAll('.history-list .day'), (day) =>
      Array.from(day.querySelectorAll('.history-card'), (card) => card.getAttribute('href')));

    expect(links()).toEqual([['/history/c', '/history/b'], ['/history/a']]);
    expect(element.querySelector('.day h2')?.textContent).toBe('Friday, January 9, 2026');
    expect(element.querySelector('.scores')?.textContent).toContain('Ada L. 42');
    const filters = Array.from(element.querySelectorAll<HTMLButtonElement>('.filters button'));
    expect(filters).toHaveSize(3);
    expect(filters[1].textContent).toContain('Ada L.');
    expect(filters[2].textContent).toContain('Grace');
    filters[2].click();
    fixture.detectChanges();
    expect(links()).toEqual([['/history/b']]);
    expect(filters[2].getAttribute('aria-pressed')).toBe('true');
    filters[0].click();
    fixture.detectChanges();
    expect(links().flat()).toHaveSize(3);
  });
});
