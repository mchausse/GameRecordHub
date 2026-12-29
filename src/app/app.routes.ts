import { Route, Routes } from '@angular/router';

import { adminGuard, authGuard, guestGuard } from './auth.guard';
import { GamesComponent } from './features/games/games.component';
import type { RoundSheetSlug } from './features/round-sheets/round-sheets.models';
import type { ScoreSheetSlug } from './features/score-sheets/score-sheets.models';

const SCORE_SHEET_GAMES: ScoreSheetSlug[] = [
  'azul', 'clank-catacombs', 'harmonies', 'wingspan', 'targi', 'its-a-wonderful-world', 'hansa-teutonica',
  'zenith', 'catan-duel', 'catan', 'mlem', 'dice-hospital', 'ticket-to-ride', 'carcassonne', 'terraforming-mars', 'ark-nova',
  'dune-imperium-uprising', 'everdell', '7-wonders', '7-wonders-duel', 'agricola', 'scythe', 'cascadia', 'sushi-go', 'sushi-go-party',
  'splendor', 'splendor-duel', 'kingdomino', 'qwixx', 'yahtzee', 'patchwork', 'forest-shuffle', 'calico', 'point-salad', 'faraway',
  'great-western-trail', 'lost-ruins-of-arnak', 'brass-birmingham', 'viticulture', 'earth', 'seti',
];
const ROUND_SHEET_GAMES: RoundSheetSlug[] = [
  'scattergories', 'skyjo', 'flip-7', 'skull-king', 'wizard', '6-nimmt', 'hearts', 'uno', 'rummikub', 'qwirkle', 'phase-10', 'tarot', 'belote',
];

export const routes: Routes = [
  { path: 'login', canActivate: [guestGuard],
    loadComponent: () => import('./features/login/login.component').then(({ LoginComponent }) => LoginComponent) },
  { path: 'games', component: GamesComponent },
  ...SCORE_SHEET_GAMES.map((game): Route => ({ path: `games/${game}`, data: { game },
    loadComponent: () => import('./features/score-sheets/score-sheets.component').then(({ ScoreSheetsComponent }) => ScoreSheetsComponent) })),
  ...ROUND_SHEET_GAMES.map((game): Route => ({ path: `games/${game}`, data: { game },
    loadComponent: () => import('./features/round-sheets/round-sheets.component').then(({ RoundSheetsComponent }) => RoundSheetsComponent) })),
  { path: 'games/fantasy-realms', loadComponent: () => import('./features/fantasy-realms/fantasy-realms.component')
    .then(({ FantasyRealmsComponent }) => FantasyRealmsComponent) },
  { path: 'games/dominion', loadComponent: () => import('./features/dominion/dominion.component')
    .then(({ DominionComponent }) => DominionComponent) },
  {
    path: 'games/castle-combo',
    loadComponent: () => import('./features/castle-combo/castle-combo.component')
      .then(({ CastleComboComponent }) => CastleComboComponent),
  },
  { path: 'games/lost-cities', loadComponent: () => import('./features/lost-cities/lost-cities.component')
    .then(({ LostCitiesComponent }) => LostCitiesComponent) },
  { path: 'games/sea-salt-paper', loadComponent: () => import('./features/sea-salt-paper/sea-salt-paper.component')
    .then(({ SeaSaltPaperComponent }) => SeaSaltPaperComponent) },
  {
    path: 'games/castles-of-burgundy',
    canDeactivate: [(
      component: import('./features/castles-of-burgundy/castles-of-burgundy.component').CastlesOfBurgundyComponent,
      _route: unknown, _state: unknown, nextState?: { url: string },
    ) => component.canLeave(nextState?.url)],
    loadComponent: () => import('./features/castles-of-burgundy/castles-of-burgundy.component')
      .then(({ CastlesOfBurgundyComponent }) => CastlesOfBurgundyComponent),
  },
  {
    path: 'games/concordia',
    loadComponent: () => import('./features/concordia/concordia.component')
      .then(({ ConcordiaComponent }) => ConcordiaComponent),
  },
  { path: 'history', canActivate: [authGuard],
    loadComponent: () => import('./features/history/history.component').then(({ HistoryComponent }) => HistoryComponent) },
  { path: 'history/:gameId', canActivate: [authGuard],
    loadComponent: () => import('./features/history/game-detail.component').then(({ GameDetailComponent }) => GameDetailComponent) },
  {
    path: 'leaderboards/:gameSlug', canActivate: [authGuard],
    loadComponent: () => import('./features/leaderboard/leaderboard.component')
      .then(({ LeaderboardComponent }) => LeaderboardComponent),
  },
  { path: 'admin', canActivate: [adminGuard],
    loadComponent: () => import('./features/admin/admin.component').then(({ AdminComponent }) => AdminComponent) },
  {
    path: 'players',
    loadComponent: () => import('./features/players/players.component')
      .then(({ PlayersComponent }) => PlayersComponent),
    canActivate: [authGuard],
  },
  {
    path: 'players/:playerId',
    loadComponent: () => import('./features/players/player-detail.component')
      .then(({ PlayerDetailComponent }) => PlayerDetailComponent),
    canActivate: [authGuard],
  },
  { path: 'feedback', loadComponent: () => import('./features/feedback/feedback.component')
    .then(({ FeedbackComponent }) => FeedbackComponent) },
  { path: 'account', loadComponent: () => import('./features/account/account.component')
    .then(({ AccountComponent }) => AccountComponent) },
  { path: 'privacy', loadComponent: () => import('./features/privacy/privacy.component')
    .then(({ PrivacyComponent }) => PrivacyComponent) },
  { path: '', pathMatch: 'full', redirectTo: 'games' },
  { path: '**', redirectTo: 'games' },
];
