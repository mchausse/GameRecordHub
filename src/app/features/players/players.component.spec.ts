import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { GameRecordsService, SavedGame } from '../../core/games/game-records.service';
import { PlayersService } from '../../core/players/players.service';
import { PlayersComponent } from './players.component';

describe('PlayersComponent', () => {
  const player = { id: 'ada', ownerUid: 'user-1', name: 'Ada', createdAt: new Date(), updatedAt: new Date() };
  let players: jasmine.SpyObj<PlayersService>;
  let records: jasmine.SpyObj<GameRecordsService>;

  beforeEach(async () => {
    players = jasmine.createSpyObj<PlayersService>('PlayersService', ['list', 'create']);
    records = jasmine.createSpyObj<GameRecordsService>('GameRecordsService', ['gamesForRatings']);
    players.list.and.resolveTo([player]);
    players.create.and.callFake(async ({ name }) => ({ ...player, id: 'grace', name }));
    records.gamesForRatings.and.resolveTo([]);
    await TestBed.configureTestingModule({
      imports: [PlayersComponent],
      providers: [provideRouter([]), { provide: PlayersService, useValue: players }, { provide: GameRecordsService, useValue: records }],
    }).compileComponents();
  });

  it('renders player cards as links to individual profiles without inline details', async () => {
    const fixture = TestBed.createComponent(PlayersComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const card = fixture.nativeElement.querySelector('.player-card') as HTMLAnchorElement;
    expect(card.getAttribute('href')).toBe('/players/ada');
    expect(card.textContent).toContain('Ada');
    expect(card.textContent).toContain('1000');
    expect(fixture.nativeElement.querySelector('.player-history')).toBeNull();
    expect(fixture.nativeElement.querySelector('.rename-player')).toBeNull();
  });

  it('ranks rated players by Elo and leaves unrated players without a place', async () => {
    const person = (id: string, name: string) => ({ ...player, id, name });
    players.list.and.resolveTo([person('ada', 'Ada'), person('grace', 'Grace'), person('new', 'Aaron')]);
    records.gamesForRatings.and.resolveTo([{
      id: 'g', gameSlug: 'castle-combo', playerNames: ['Ada', 'Grace'], playerIds: ['ada', 'grace'],
      scores: [{ gold: 0 }, { gold: 0 }], totals: [10, 40], winnerName: 'Grace', winnerPlayerId: 'grace',
      completedAt: new Date(), createdAt: new Date(),
    } as unknown as SavedGame]);
    const fixture = TestBed.createComponent(PlayersComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const cards = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.player-card'));
    expect(cards.map((card) => [card.querySelector('.place')?.textContent, card.querySelector('strong')?.textContent]))
      .toEqual([['1', 'Grace'], ['2', 'Ada'], ['–', 'Aaron']]);
    expect(cards[0].querySelector('.record')?.textContent).toBe('Games: 1 · Wins: 1 (100%)');
  });

  it('creates a player and updates the list', async () => {
    const fixture = TestBed.createComponent(PlayersComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector('.create-player input') as HTMLInputElement;
    input.value = 'Grace';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.create-player button') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(players.create).toHaveBeenCalledWith({ name: 'Grace' });
    expect(fixture.nativeElement.querySelectorAll('.player-card')).toHaveSize(2);
    expect(fixture.nativeElement.querySelectorAll('.player-card')[1].getAttribute('href')).toBe('/players/grace');
  });

  it('renders an empty state and reports loading and creation errors', async () => {
    players.list.and.resolveTo([]);
    const fixture = TestBed.createComponent(PlayersComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.empty')).not.toBeNull();
    players.create.and.rejectWith(new Error('failed'));
    await fixture.componentInstance.createPlayer();
    expect(fixture.componentInstance.error()).toContain('Unable to create');

    players.list.and.rejectWith(new Error('failed'));
    const failed = TestBed.createComponent(PlayersComponent).componentInstance;
    await failed.ngOnInit();
    expect(failed.error()).toContain('Unable to load');
  });
});
