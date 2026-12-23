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
    expect(fixture.nativeElement.querySelectorAll('.heading p').length).toBe(1);
  });

  it('formats Lost Cities and Sea Salt & Paper scores', () => {
    const component = TestBed.createComponent(HistoryComponent).componentInstance;
    const lost = {
      roundScores: [{ player1: -10, player2: 4 }],
      totals: { player1: -10, player2: 4 },
    } as unknown as SavedGame;
    const sea = {
      roundScores: [[40, 20]],
      totals: [40, 20],
    } as unknown as SavedGame;

    expect(component.roundDisplay(lost, 0)).toBe('-10–4');
    expect(component.totalDisplay(lost)).toBe('-10 – 4');
    expect(component.roundDisplay(sea, 0)).toBe('40–20');
    expect(component.totalDisplay(sea)).toBe('40 – 20');
  });

  it('labels and totals Castle Combo games without rounds', () => {
    const component = TestBed.createComponent(HistoryComponent).componentInstance;
    const castle = {
      gameSlug: 'castle-combo',
      totals: [42, 38],
    } as unknown as SavedGame;

    expect(component.gameLabel(castle)).toBe('Castle Combo');
    expect(component.roundDisplay(castle, 0)).toBe('');
    expect(component.totalDisplay(castle)).toBe('42 – 38');
  });

  it('labels Concordia games without rounds', () => {
    const component = TestBed.createComponent(HistoryComponent).componentInstance;
    const game = { gameSlug: 'concordia', totals: [10, 20, 30, 40, 50] } as SavedGame;
    expect(component.gameLabel(game)).toBe('Concordia');
    expect(component.roundDisplay(game, 0)).toBe('');
    expect(component.totalDisplay(game)).toBe('10 – 20 – 30 – 40 – 50');
  });

  it('labels Castles of Burgundy games without rounds', () => {
    const component = TestBed.createComponent(HistoryComponent).componentInstance;
    const game = { gameSlug: 'castles-of-burgundy', totals: [110, 125] } as SavedGame;
    expect(component.gameLabel(game)).toBe('The Castles of Burgundy');
    expect(component.roundDisplay(game, 0)).toBe('');
    expect(component.totalDisplay(game)).toBe('110 – 125');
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
});
