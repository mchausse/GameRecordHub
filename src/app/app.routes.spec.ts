import { TestBed } from '@angular/core/testing';
import { routes } from './app.routes';
import { CastleComboComponent } from './features/castle-combo/castle-combo.component';
import { ConcordiaComponent } from './features/concordia/concordia.component';
import { LostCitiesComponent } from './features/lost-cities/lost-cities.component';
import { SeaSaltPaperComponent } from './features/sea-salt-paper/sea-salt-paper.component';
import { ScoreSheetsComponent } from './features/score-sheets/score-sheets.component';
import { authGuard } from './auth.guard';
import { PlayerDetailComponent } from './features/players/player-detail.component';

describe('game routes', () => {
  [
    { path: 'games/azul', component: ScoreSheetsComponent },
    { path: 'games/clank-catacombs', component: ScoreSheetsComponent },
    { path: 'games/harmonies', component: ScoreSheetsComponent },
    { path: 'games/wingspan', component: ScoreSheetsComponent },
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

    it('protects and loads the player profile route', async () => {
      const route = routes.find((candidate) => candidate.path === 'players/:playerId');
      expect(route?.canActivate).toContain(authGuard);
      expect(await TestBed.runInInjectionContext(() => route!.loadComponent!())).toBe(PlayerDetailComponent);
    });
  });
});
