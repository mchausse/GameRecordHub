import { TestBed } from '@angular/core/testing';
import { routes } from './app.routes';
import { CastleComboComponent } from './features/castle-combo/castle-combo.component';
import { ConcordiaComponent } from './features/concordia/concordia.component';
import { LostCitiesComponent } from './features/lost-cities/lost-cities.component';
import { SeaSaltPaperComponent } from './features/sea-salt-paper/sea-salt-paper.component';
import { RoundSheetsComponent } from './features/round-sheets/round-sheets.component';
import { ScoreSheetsComponent } from './features/score-sheets/score-sheets.component';
import { adminGuard, authGuard, guestGuard, unfinishedGameGuard } from './auth.guard';
import { AccountComponent } from './features/account/account.component';
import { PrivacyComponent } from './features/privacy/privacy.component';
import { AdminComponent } from './features/admin/admin.component';
import { CastlesOfBurgundyComponent } from './features/castles-of-burgundy/castles-of-burgundy.component';
import { DominionComponent } from './features/dominion/dominion.component';
import { FantasyRealmsComponent } from './features/fantasy-realms/fantasy-realms.component';
import { GameDetailComponent } from './features/history/game-detail.component';
import { HistoryComponent } from './features/history/history.component';
import { LeaderboardComponent } from './features/leaderboard/leaderboard.component';
import { LoginComponent } from './features/login/login.component';
import { PlayersComponent } from './features/players/players.component';
import { GAME_SLUGS } from './shared/games';
import { PlayerDetailComponent } from './features/players/player-detail.component';

describe('game routes', () => {
  [
    { path: 'games/azul', component: ScoreSheetsComponent },
    { path: 'games/clank-catacombs', component: ScoreSheetsComponent },
    { path: 'games/harmonies', component: ScoreSheetsComponent },
    { path: 'games/wingspan', component: ScoreSheetsComponent },
    ...['targi', 'its-a-wonderful-world', 'hansa-teutonica', 'zenith', 'catan-duel', 'catan', 'mlem', 'dice-hospital',
      'ticket-to-ride', 'carcassonne', 'terraforming-mars', 'ark-nova', 'dune-imperium-uprising', 'everdell', '7-wonders', '7-wonders-duel',
      'agricola', 'scythe', 'cascadia', 'sushi-go', 'sushi-go-party',
      'splendor', 'splendor-duel', 'kingdomino', 'qwixx', 'yahtzee', 'patchwork', 'forest-shuffle', 'calico', 'point-salad', 'faraway',
      'great-western-trail', 'lost-ruins-of-arnak', 'brass-birmingham', 'viticulture', 'earth', 'seti']
      .map((slug) => ({ path: `games/${slug}`, component: ScoreSheetsComponent })),
    { path: 'games/skyjo', component: RoundSheetsComponent },
    { path: 'games/scattergories', component: RoundSheetsComponent },
    { path: 'games/flip-7', component: RoundSheetsComponent },
    { path: 'games/skull-king', component: RoundSheetsComponent },
    { path: 'games/wizard', component: RoundSheetsComponent },
    ...['6-nimmt', 'hearts', 'uno', 'rummikub', 'qwirkle', 'phase-10', 'tarot', 'belote']
      .map((slug) => ({ path: `games/${slug}`, component: RoundSheetsComponent })),
    { path: 'games/fantasy-realms', component: FantasyRealmsComponent },
    { path: 'games/castle-combo', component: CastleComboComponent },
    { path: 'games/concordia', component: ConcordiaComponent },
    { path: 'games/lost-cities', component: LostCitiesComponent },
    { path: 'games/sea-salt-paper', component: SeaSaltPaperComponent },
  ].forEach(({ path, component }) => {
    it(`loads ${path}`, async () => {
      const route = routes.find((candidate) => candidate.path === path);
      expect(route?.loadComponent).toBeDefined();
      const loaded = await TestBed.runInInjectionContext(() => route!.loadComponent!());
      expect(loaded).toBe(component);
    });
  });

  [
    { path: 'games/castles-of-burgundy', component: CastlesOfBurgundyComponent },
    { path: 'games/dominion', component: DominionComponent },
    { path: 'account', component: AccountComponent },
    { path: 'privacy', component: PrivacyComponent },
    { path: 'login', component: LoginComponent, guard: guestGuard },
    { path: 'history', component: HistoryComponent, guard: authGuard },
    { path: 'players', component: PlayersComponent, guard: authGuard },
    { path: 'players/:playerId', component: PlayerDetailComponent, guard: authGuard },
    { path: 'admin', component: AdminComponent, guard: adminGuard },
  ].forEach(({ path, component, guard }) => {
    it(`loads ${path}${guard ? ' behind its guard' : ''}`, async () => {
      const route = routes.find((candidate) => candidate.path === path);
      if (guard) expect(route?.canActivate).toContain(guard);
      expect(await TestBed.runInInjectionContext(() => route!.loadComponent!())).toBe(component);
    });
  });

  it('loads the game detail and leaderboard pages', async () => {
    for (const [prefix, component] of [['history/', GameDetailComponent], ['leaderboards/', LeaderboardComponent]] as const) {
      const route = routes.find((candidate) => candidate.path?.startsWith(prefix));
      expect(await TestBed.runInInjectionContext(() => route!.loadComponent!())).toBe(component);
    }
  });

  it('checks the unfinished game in the address of every score sheet', () => {
    const sheets = routes.filter(({ path }) => path?.startsWith('games/'));
    expect(sheets.map(({ path }) => path!.slice('games/'.length)).sort()).toEqual([...GAME_SLUGS].sort());
    expect(sheets.every(({ canActivate }) => canActivate?.includes(unfinishedGameGuard))).toBeTrue();
  });
});
