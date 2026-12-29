import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { GameSummary } from '../../core/games/game-outcome';
import { GameRecordsService } from '../../core/games/game-records.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { SavedPlayer } from '../../core/players/player.models';
import { PlayersService } from '../../core/players/players.service';
import { GamesComponent } from './games.component';

const summary = (id: string, gameSlug: string, day: number, extra = {}) => ({
  id, gameSlug, playerNames: ['Ada', 'Grace'], totals: [20, 10], winnerIndex: 0, winnerName: 'Ada',
  completedAt: new Date(2026, 0, day), createdAt: new Date(2026, 0, day), ...extra,
}) as unknown as GameSummary;

describe('GamesComponent', () => {
  const user = signal<{ uid: string } | null>(null);
  let records: jasmine.SpyObj<GameRecordsService>;
  let players: jasmine.SpyObj<PlayersService>;
  let fixture: ComponentFixture<GamesComponent>;
  let element: HTMLElement;

  beforeEach(() => {
    localStorage.removeItem('game-record-hub-locale');
    user.set(null);
    records = jasmine.createSpyObj<GameRecordsService>('GameRecordsService', ['recentGames']);
    records.recentGames.and.resolveTo([]);
    players = jasmine.createSpyObj<PlayersService>('PlayersService', ['list']);
    players.list.and.resolveTo([]);
    TestBed.configureTestingModule({
      imports: [GamesComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { user } },
        { provide: GameRecordsService, useValue: records },
        { provide: PlayersService, useValue: players },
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
      ['6 nimmt!', '/games/6-nimmt', '/leaderboards/6-nimmt'],
      ['7 Wonders', '/games/7-wonders', '/leaderboards/7-wonders'],
      ['7 Wonders Duel', '/games/7-wonders-duel', '/leaderboards/7-wonders-duel'],
      ['Agricola', '/games/agricola', '/leaderboards/agricola'],
      ['Ark Nova', '/games/ark-nova', '/leaderboards/ark-nova'],
      ['Azul', '/games/azul', '/leaderboards/azul'],
      ['Belote', '/games/belote', '/leaderboards/belote'],
      ['Brass: Birmingham', '/games/brass-birmingham', '/leaderboards/brass-birmingham'],
      ['Calico', '/games/calico', '/leaderboards/calico'],
      ['Carcassonne', '/games/carcassonne', '/leaderboards/carcassonne'],
      ['Cascadia', '/games/cascadia', '/leaderboards/cascadia'],
      ['Castle Combo', '/games/castle-combo', '/leaderboards/castle-combo'],
      ['Catan', '/games/catan', '/leaderboards/catan'],
      ['Catan Duel', '/games/catan-duel', '/leaderboards/catan-duel'],
      ['Clank! Catacombs', '/games/clank-catacombs', '/leaderboards/clank-catacombs'],
      ['Concordia', '/games/concordia', '/leaderboards/concordia'],
      ['Dice Hospital', '/games/dice-hospital', '/leaderboards/dice-hospital'],
      ['Dominion', '/games/dominion', '/leaderboards/dominion'],
      ['Dune: Imperium – Uprising', '/games/dune-imperium-uprising', '/leaderboards/dune-imperium-uprising'],
      ['Earth', '/games/earth', '/leaderboards/earth'],
      ['Everdell', '/games/everdell', '/leaderboards/everdell'],
      ['Fantasy Realms', '/games/fantasy-realms', '/leaderboards/fantasy-realms'],
      ['Faraway', '/games/faraway', '/leaderboards/faraway'],
      ['Flip 7', '/games/flip-7', '/leaderboards/flip-7'],
      ['Forest Shuffle', '/games/forest-shuffle', '/leaderboards/forest-shuffle'],
      ['Great Western Trail', '/games/great-western-trail', '/leaderboards/great-western-trail'],
      ['Hansa Teutonica', '/games/hansa-teutonica', '/leaderboards/hansa-teutonica'],
      ['Harmonies', '/games/harmonies', '/leaderboards/harmonies'],
      ['Hearts', '/games/hearts', '/leaderboards/hearts'],
      ['It’s a Wonderful World', '/games/its-a-wonderful-world', '/leaderboards/its-a-wonderful-world'],
      ['Kingdomino', '/games/kingdomino', '/leaderboards/kingdomino'],
      ['Lost Cities', '/games/lost-cities', '/leaderboards/lost-cities'],
      ['Lost Ruins of Arnak', '/games/lost-ruins-of-arnak', '/leaderboards/lost-ruins-of-arnak'],
      ['MLEM: Space Agency', '/games/mlem', '/leaderboards/mlem'],
      ['Patchwork', '/games/patchwork', '/leaderboards/patchwork'],
      ['Phase 10', '/games/phase-10', '/leaderboards/phase-10'],
      ['Point Salad', '/games/point-salad', '/leaderboards/point-salad'],
      ['Qwirkle', '/games/qwirkle', '/leaderboards/qwirkle'],
      ['Qwixx', '/games/qwixx', '/leaderboards/qwixx'],
      ['Rummikub', '/games/rummikub', '/leaderboards/rummikub'],
      ['Scattergories', '/games/scattergories', '/leaderboards/scattergories'],
      ['Scythe', '/games/scythe', '/leaderboards/scythe'],
      ['Sea Salt & Paper', '/games/sea-salt-paper', '/leaderboards/sea-salt-paper'],
      ['SETI', '/games/seti', '/leaderboards/seti'],
      ['Skull King', '/games/skull-king', '/leaderboards/skull-king'],
      ['Skyjo', '/games/skyjo', '/leaderboards/skyjo'],
      ['Splendor', '/games/splendor', '/leaderboards/splendor'],
      ['Splendor Duel', '/games/splendor-duel', '/leaderboards/splendor-duel'],
      ['Sushi Go Party!', '/games/sushi-go-party', '/leaderboards/sushi-go-party'],
      ['Sushi Go!', '/games/sushi-go', '/leaderboards/sushi-go'],
      ['Targi', '/games/targi', '/leaderboards/targi'],
      ['Tarot', '/games/tarot', '/leaderboards/tarot'],
      ['Terraforming Mars', '/games/terraforming-mars', '/leaderboards/terraforming-mars'],
      ['The Castles of Burgundy', '/games/castles-of-burgundy', '/leaderboards/castles-of-burgundy'],
      ['Ticket to Ride', '/games/ticket-to-ride', '/leaderboards/ticket-to-ride'],
      ['UNO', '/games/uno', '/leaderboards/uno'],
      ['Viticulture', '/games/viticulture', '/leaderboards/viticulture'],
      ['Wingspan', '/games/wingspan', '/leaderboards/wingspan'],
      ['Wizard', '/games/wizard', '/leaderboards/wizard'],
      ['Yahtzee', '/games/yahtzee', '/leaderboards/yahtzee'],
      ['Zenith', '/games/zenith', '/leaderboards/zenith'],
    ]);
    expect(entries[31].querySelector('.leaderboard-link')?.getAttribute('aria-label')).toBe('Best scores: Lost Cities');
    expect(entries.every((entry) => entry.querySelector('app-game-icon svg'))).toBeTrue();
  });

  it('does not load or show recent games for guests', async () => {
    await create();
    expect(records.recentGames).not.toHaveBeenCalled();
    expect(element.querySelector('.recent')).toBeNull();
  });

  it('keeps games alphabetical whatever was played last and lists the latest results', async () => {
    user.set({ uid: 'owner' });
    records.recentGames.and.resolveTo([
      summary('g5', 'wingspan', 9), summary('g4', 'azul', 8, { winnerIndex: null, winnerName: 'Tie' }),
      summary('g3', 'wingspan', 7), summary('g2', 'lost-cities', 6, { totals: { player1: 5, player2: -3 } }),
      summary('g1', 'dominion', 5, { tied: false }),
    ]);
    await create();

    expect(names()).toHaveSize(61);
    expect(names()).toEqual([...names()].sort((a, b) => a!.localeCompare(b!, 'en')));
    expect(element.querySelector('.game-card[href="/games/wingspan"] .meta')?.textContent)
      .toContain('1–5 players · Played Jan 9, 2026');
    const recent = Array.from(element.querySelectorAll('.recent-game'));
    expect(recent.map((game) => game.getAttribute('href'))).toEqual(['/history/g5', '/history/g4', '/history/g3', '/history/g2']);
    expect(recent[0].textContent).toContain('Ada won');
    expect(recent[1].textContent).toContain('Match tied');
    expect(recent[3].querySelector('.score')?.textContent).toBe('5–-3');
  });

  const saved = (...ids: string[]) => ids.map((id) => ({ id, name: id })) as SavedPlayer[];
  const chips = () => Array.from(element.querySelectorAll<HTMLButtonElement>('.table button'));

  it('fills the table at ten players', async () => {
    user.set({ uid: 'owner' });
    players.list.and.resolveTo(saved('A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'));
    await create();
    chips().slice(0, 10).forEach((chip) => chip.click());
    fixture.detectChanges();
    expect(chips().map((chip) => chip.disabled)).toEqual([...Array(10).fill(false), true]);
  });

  it('picks who is at the table and flags games that are too small', async () => {
    user.set({ uid: 'owner' });
    players.list.and.resolveTo(saved('Ada', 'Grace', 'Mia', 'Sam', 'Zoe'));
    await create();
    expect(chips().map((chip) => chip.textContent)).toEqual(['Ada', 'Grace', 'Mia', 'Sam', 'Zoe', 'Guest']);
    expect(element.querySelector('#table-label')?.textContent).toBe('At the table');
    const crowded = () => Array.from(element.querySelectorAll('.crowded h2'), (title) => title.textContent);
    for (const index of [0, 5, 1]) chips()[index].click();
    fixture.detectChanges();
    expect(element.querySelector('#table-label')?.textContent).toBe('At the table · 3');
    expect(chips().map((chip) => chip.getAttribute('aria-pressed'))).toEqual(['true', 'true', 'false', 'false', 'false', 'true']);
    expect(crowded()).toEqual(['7 Wonders Duel', 'Belote', 'Catan Duel', 'Lost Cities', 'Patchwork', 'Splendor Duel', 'Targi', 'Zenith']);
    expect(element.querySelector('.crowded .meta')?.textContent).toContain('2 players · Too many players');
    for (const index of [2, 3]) chips()[index].click();
    fixture.detectChanges();
    expect(crowded()).toHaveSize(29);
    expect(chips().every((chip) => !chip.disabled)).toBeTrue();
    chips()[0].click();
    fixture.detectChanges();
    expect(chips()[0].getAttribute('aria-pressed')).toBe('false');
    expect(chips()[4].disabled).toBeFalse();
  });

  it('shows no table without saved players, and an error when they fail to load', async () => {
    await create();
    expect(players.list).not.toHaveBeenCalled();
    user.set({ uid: 'owner' });
    await update();
    expect(element.querySelector('.table')).toBeNull();
    spyOn(console, 'error');
    players.list.and.rejectWith(new Error('failed'));
    user.set({ uid: 'another' });
    await update();
    expect(element.querySelector('.table[role="alert"]')?.textContent).toContain('Unable to load your saved players');
    expect(names()).toHaveSize(61);
  });

  it('filters by name and says when nothing matches', async () => {
    await create();
    search(' CASTLE ');
    expect(names()).toEqual(['Castle Combo', 'The Castles of Burgundy']);
    search('chess');
    expect(names()).toEqual([]);
    expect(element.querySelector('.library')?.textContent).toContain('No game matches your search.');
    search('');
    expect(names()).toHaveSize(61);
  });

  it('keeps the games usable when recent games fail to load', async () => {
    spyOn(console, 'error');
    user.set({ uid: 'owner' });
    records.recentGames.and.rejectWith(new Error('failed'));
    await create();
    expect(names()).toHaveSize(61);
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
    expect(names()[0]).toBe('6 nimmt!');
  });

  for (const [locale, heading] of [
    ['en-CA', 'What are you playing?'], ['fr-CA', 'À quoi jouez-vous ?'], ['es', '¿A qué juegas?'], ['de', 'Was spielst du?'],
  ]) {
    it(`renders the page in ${locale}`, async () => {
      await create();
      await TestBed.inject(I18nService).setLocale(locale);
      fixture.detectChanges();
      expect(element.querySelector('h1')?.textContent).toBe(heading);
    });
  }
});
