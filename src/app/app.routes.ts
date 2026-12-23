import { Routes } from '@angular/router';

import { adminGuard, authGuard, guestGuard } from './auth.guard';
import { GamesComponent } from './features/games/games.component';

export const routes: Routes = [
  { path: 'login', canActivate: [guestGuard],
    loadComponent: () => import('./features/login/login.component').then(({ LoginComponent }) => LoginComponent) },
  { path: 'games', component: GamesComponent },
  { path: 'games/azul', data: { game: 'azul' },
    loadComponent: () => import('./features/score-sheets/score-sheets.component').then(({ ScoreSheetsComponent }) => ScoreSheetsComponent) },
  { path: 'games/clank-catacombs', data: { game: 'clank-catacombs' },
    loadComponent: () => import('./features/score-sheets/score-sheets.component').then(({ ScoreSheetsComponent }) => ScoreSheetsComponent) },
  { path: 'games/harmonies', data: { game: 'harmonies' },
    loadComponent: () => import('./features/score-sheets/score-sheets.component').then(({ ScoreSheetsComponent }) => ScoreSheetsComponent) },
  { path: 'games/wingspan', data: { game: 'wingspan' },
    loadComponent: () => import('./features/score-sheets/score-sheets.component').then(({ ScoreSheetsComponent }) => ScoreSheetsComponent) },
  { path: 'games/targi', data: { game: 'targi' },
    loadComponent: () => import('./features/score-sheets/score-sheets.component').then(({ ScoreSheetsComponent }) => ScoreSheetsComponent) },
  { path: 'games/its-a-wonderful-world', data: { game: 'its-a-wonderful-world' },
    loadComponent: () => import('./features/score-sheets/score-sheets.component').then(({ ScoreSheetsComponent }) => ScoreSheetsComponent) },
  { path: 'games/hansa-teutonica', data: { game: 'hansa-teutonica' },
    loadComponent: () => import('./features/score-sheets/score-sheets.component').then(({ ScoreSheetsComponent }) => ScoreSheetsComponent) },
  { path: 'games/zenith', data: { game: 'zenith' },
    loadComponent: () => import('./features/score-sheets/score-sheets.component').then(({ ScoreSheetsComponent }) => ScoreSheetsComponent) },
  { path: 'games/catan-duel', data: { game: 'catan-duel' },
    loadComponent: () => import('./features/score-sheets/score-sheets.component').then(({ ScoreSheetsComponent }) => ScoreSheetsComponent) },
  { path: 'games/catan', data: { game: 'catan' },
    loadComponent: () => import('./features/score-sheets/score-sheets.component').then(({ ScoreSheetsComponent }) => ScoreSheetsComponent) },
  { path: 'games/mlem', data: { game: 'mlem' },
    loadComponent: () => import('./features/score-sheets/score-sheets.component').then(({ ScoreSheetsComponent }) => ScoreSheetsComponent) },
  { path: 'games/dice-hospital', data: { game: 'dice-hospital' },
    loadComponent: () => import('./features/score-sheets/score-sheets.component').then(({ ScoreSheetsComponent }) => ScoreSheetsComponent) },
  { path: 'games/scattergories', data: { game: 'scattergories' },
    loadComponent: () => import('./features/round-sheets/round-sheets.component').then(({ RoundSheetsComponent }) => RoundSheetsComponent) },
  { path: 'games/skyjo', data: { game: 'skyjo' },
    loadComponent: () => import('./features/round-sheets/round-sheets.component').then(({ RoundSheetsComponent }) => RoundSheetsComponent) },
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
  { path: '', pathMatch: 'full', redirectTo: 'games' },
  { path: '**', redirectTo: 'games' },
];
