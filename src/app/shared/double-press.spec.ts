import { CastleComboComponent } from '../features/castle-combo/castle-combo.component';
import { CastlesOfBurgundyComponent } from '../features/castles-of-burgundy/castles-of-burgundy.component';
import { ConcordiaComponent } from '../features/concordia/concordia.component';
import { DominionComponent } from '../features/dominion/dominion.component';
import { LostCitiesComponent } from '../features/lost-cities/lost-cities.component';
import { PlayerDetailComponent } from '../features/players/player-detail.component';
import { PlayersComponent } from '../features/players/players.component';
import { RoundSheetsComponent } from '../features/round-sheets/round-sheets.component';
import { ScoreSheetsComponent } from '../features/score-sheets/score-sheets.component';
import { SeaSaltPaperComponent } from '../features/sea-salt-paper/sea-salt-paper.component';

describe('Pressing a button again while it is saving', () => {
  // Has nothing but the busy flag, so any further step would throw.
  const busy = { saving: () => true, player: () => ({ name: 'Ada' }) };
  const actions: Array<[string, (this: any) => Promise<void>]> = [
    ['Castle Combo', CastleComboComponent.prototype.saveGame],
    ['Concordia', ConcordiaComponent.prototype.saveGame],
    ['Dominion', DominionComponent.prototype.saveGame],
    ['Lost Cities', LostCitiesComponent.prototype.saveGame],
    ['round sheets', RoundSheetsComponent.prototype.saveGame],
    ['score sheets', ScoreSheetsComponent.prototype.saveGame],
    ['Sea Salt & Paper', SeaSaltPaperComponent.prototype.saveGame],
    ['a Burgundy draft', CastlesOfBurgundyComponent.prototype.saveDraft],
    ['a finished Burgundy game', CastlesOfBurgundyComponent.prototype.complete],
    ['a discarded Burgundy draft', CastlesOfBurgundyComponent.prototype.discard],
    ['a new player', PlayersComponent.prototype.createPlayer],
    ['a renamed player', PlayerDetailComponent.prototype.renamePlayer],
  ];

  for (const [name, action] of actions) {
    it(`does nothing for ${name}`, async () => {
      await expectAsync(action.call(busy)).toBeResolved();
    });
  }
});
