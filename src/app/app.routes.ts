import { Routes } from '@angular/router';

import { adminGuard, authGuard, guestGuard } from './auth.guard';
import { GamesComponent } from './features/games/games.component';
import { HistoryComponent } from './features/history/history.component';
import { LoginComponent } from './features/login/login.component';

export const routes: Routes = [
  { path: 'login', component: LoginComponent, canActivate: [guestGuard] },
  { path: 'games', component: GamesComponent },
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
    path: 'games/concordia',
    loadComponent: () => import('./features/concordia/concordia.component')
      .then(({ ConcordiaComponent }) => ConcordiaComponent),
  },
  { path: 'history', component: HistoryComponent, canActivate: [authGuard] },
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
  { path: '', pathMatch: 'full', redirectTo: 'games' },
  { path: '**', redirectTo: 'games' },
];
