import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { GameSummary } from '../../core/games/game-outcome';
import { GameRecordsService } from '../../core/games/game-records.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { GamesComponent } from './games.component';

const summary = (id: string, gameSlug: string, day: number, extra = {}) => ({
  id, gameSlug, playerNames: ['Ada', 'Grace'], totals: [20, 10], winnerIndex: 0, winnerName: 'Ada',
  completedAt: new Date(2026, 0, day), createdAt: new Date(2026, 0, day), ...extra,
}) as unknown as GameSummary;

describe('GamesComponent', () => {
  const user = signal<{ uid: string } | null>(null);
  let records: jasmine.SpyObj<GameRecordsService>;
  let fixture: ComponentFixture<GamesComponent>;
  let element: HTMLElement;

  beforeEach(() => {
    localStorage.removeItem('game-record-hub-locale');
    user.set(null);
    records = jasmine.createSpyObj<GameRecordsService>('GameRecordsService', ['recentGames']);
    records.recentGames.and.resolveTo([]);
    TestBed.configureTestingModule({
      imports: [GamesComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { user } },
        { provide: GameRecordsService, useValue: records },
      ],
    });
  });

  afterEach(() => localStorage.removeItem('game-record-hub-locale'));

  async function create(): Promise<void> {
    fixture = TestBed.createComponent(GamesComponent);
    element = fixture.nativeElement;
    await update();
  }

  async function update(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const names = () => Array.from(element.querySelectorAll('.game-card h2'), (title) => title.textContent?.trim());

  function search(text: string): void {
    const input = element.querySelector<HTMLInputElement>('input[type="search"]')!;
    input.value = text;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  it('links every supported game to its score sheet and leaderboard', async () => {
    await create();
    const entries = Array.from(element.querySelectorAll<HTMLElement>('.game-entry'));
    expect(entries.map((entry) => [
      entry.querySelector('h2')?.textContent?.trim(),
      entry.querySelector('.game-card')?.getAttribute('href'),
      entry.querySelector('.leaderboard-link')?.getAttribute('href'),
    ])).toEqual([
      ['Azul', '/games/azul', '/leaderboards/azul'],
      ['Castle Combo', '/games/castle-combo', '/leaderboards/castle-combo'],
      ['Clank! Catacombs', '/games/clank-catacombs', '/leaderboards/clank-catacombs'],
      ['Concordia', '/games/concordia', '/leaderboards/concordia'],
      ['Dominion', '/games/dominion', '/leaderboards/dominion'],
      ['Harmonies', '/games/harmonies', '/leaderboards/harmonies'],
      ['Lost Cities', '/games/lost-cities', '/leaderboards/lost-cities'],
      ['Sea Salt & Paper', '/games/sea-salt-paper', '/leaderboards/sea-salt-paper'],
      ['The Castles of Burgundy', '/games/castles-of-burgundy', '/leaderboards/castles-of-burgundy'],
      ['Wingspan', '/games/wingspan', '/leaderboards/wingspan'],
    ]);
    expect(entries[6].querySelector('.leaderboard-link')?.getAttribute('aria-label')).toBe('Best scores: Lost Cities');
    expect(entries.every((entry) => entry.querySelector('app-game-icon svg'))).toBeTrue();
  });

  it('does not load or show recent games for guests', async () => {
    await create();
    expect(records.recentGames).not.toHaveBeenCalled();
    expect(element.querySelector('.recent')).toBeNull();
  });

  it('puts the most recently played games first and lists the latest results', async () => {
    user.set({ uid: 'owner' });
    records.recentGames.and.resolveTo([
      summary('g5', 'wingspan', 9), summary('g4', 'azul', 8, { winnerIndex: null, winnerName: 'Tie' }),
      summary('g3', 'wingspan', 7), summary('g2', 'lost-cities', 6, { totals: { player1: 5, player2: -3 } }),
      summary('g1', 'dominion', 5, { tied: false }),
    ]);
    await create();

    expect(names().slice(0, 5)).toEqual(['Wingspan', 'Azul', 'Lost Cities', 'Dominion', 'Castle Combo']);
    expect(element.querySelector('.game-card .meta')?.textContent).toContain('1–5 players · Played Jan 9, 2026');
    const recent = Array.from(element.querySelectorAll('.recent-game'));
    expect(recent.map((game) => game.getAttribute('href'))).toEqual(['/history/g5', '/history/g4', '/history/g3', '/history/g2']);
    expect(recent[0].textContent).toContain('Ada won');
    expect(recent[1].textContent).toContain('Match tied');
    expect(recent[3].querySelector('.score')?.textContent).toBe('5–-3');
  });

  it('filters by name and says when nothing matches', async () => {
    await create();
    search(' CASTLE ');
    expect(names()).toEqual(['Castle Combo', 'The Castles of Burgundy']);
    search('chess');
    expect(names()).toEqual([]);
    expect(element.querySelector('.library')?.textContent).toContain('No game matches your search.');
    search('');
    expect(names()).toHaveSize(10);
  });

  it('keeps the games usable when recent games fail to load', async () => {
    spyOn(console, 'error');
    user.set({ uid: 'owner' });
    records.recentGames.and.rejectWith(new Error('failed'));
    await create();
    expect(names()).toHaveSize(10);
    expect(element.querySelector('.recent [role="alert"]')?.textContent).toContain('Unable to load');
  });

  it('shows an empty state before the first saved game', async () => {
    user.set({ uid: 'owner' });
    await create();
    expect(element.querySelector('.recent')?.textContent).toContain('No completed games yet');
  });

  it('never shows games from an account that has signed out', async () => {
    user.set({ uid: 'owner' });
    let resolve!: (games: GameSummary[]) => void;
    records.recentGames.and.returnValue(new Promise((done) => { resolve = done; }));
    fixture = TestBed.createComponent(GamesComponent);
    element = fixture.nativeElement;
    fixture.detectChanges();
    user.set(null);
    fixture.detectChanges();
    resolve([summary('private', 'wingspan', 9)]);
    await update();
    expect(fixture.componentInstance.recent()).toEqual([]);
    expect(names()[0]).toBe('Azul');
  });

  for (const [locale, heading] of [
    ['en-CA', 'What are you playing?'], ['fr-CA', 'À quoi jouez-vous ?'], ['es', '¿A qué juegas?'], ['de', 'Was spielst du?'],
  ]) {
    it(`renders the page in ${locale}`, async () => {
      await create();
      TestBed.inject(I18nService).setLocale(locale);
      fixture.detectChanges();
      expect(element.querySelector('h1')?.textContent).toBe(heading);
    });
  }
});
