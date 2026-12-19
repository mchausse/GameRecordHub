import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { GameRecordsService } from '../../core/games/game-records.service';
import { PlayersService } from '../../core/players/players.service';
import { SCORE_SHEETS, ScoreSheetSlug } from './score-sheets.models';
import { ScoreSheetsComponent } from './score-sheets.component';

for (const slug of ['azul', 'harmonies', 'wingspan', 'clank-catacombs'] as ScoreSheetSlug[]) {
  describe(`${slug} score sheet`, () => {
    let records: jasmine.SpyObj<GameRecordsService>;

    beforeEach(async () => {
      records = jasmine.createSpyObj('GameRecordsService', ['saveScoreSheetGame']);
      records.saveScoreSheetGame.and.resolveTo('game');
      const players = jasmine.createSpyObj('PlayersService', ['list']);
      players.list.and.resolveTo([]);
      const router = jasmine.createSpyObj('Router', ['navigateByUrl']);
      router.navigateByUrl.and.resolveTo(true);
      await TestBed.configureTestingModule({
        imports: [ScoreSheetsComponent],
        providers: [
          { provide: ActivatedRoute, useValue: { snapshot: { data: { game: slug } } } },
          { provide: Router, useValue: router },
          { provide: AuthService, useValue: { user: signal({ uid: 'user' }), ready: Promise.resolve() } },
          { provide: PlayersService, useValue: players },
          { provide: GameRecordsService, useValue: records },
        ],
      }).compileComponents();
    });

    for (let count = SCORE_SHEETS[slug].minPlayers; count <= SCORE_SHEETS[slug].maxPlayers; count++) {
      it(`scores and saves ${count} players`, async () => {
        const fixture = TestBed.createComponent(ScoreSheetsComponent);
        fixture.detectChanges();
        const component = fixture.componentInstance;
        component.updateCount(count);
        for (let index = 0; index < count; index++) {
          component.updateValue(index, 0, index + 10);
          if (slug === 'clank-catacombs') component.updateOutcome(index, 'rescued');
        }
        expect(component.total(count - 1)).toBe(count + 9);
        await component.saveGame();
        expect(records.saveScoreSheetGame).toHaveBeenCalledWith(jasmine.objectContaining({
          gameSlug: slug, playerNames: component.activeNames,
        }));
        if (count === 1) expect(component.result()).toBe('Solo score');
      });
    }

    it('does not save blank or invalid values', async () => {
      const fixture = TestBed.createComponent(ScoreSheetsComponent);
      fixture.detectChanges();
      const component = fixture.componentInstance;
      component.updateValue(0, 0, null);
      expect(component.total(0)).toBeNull();
      await component.saveGame();
      expect(records.saveScoreSheetGame).not.toHaveBeenCalled();
      component.updateValue(0, 0, -1);
      expect(component.validScores).toBeNull();
    });

    if (slug === 'clank-catacombs') {
      it('requires an outcome for every player before saving', async () => {
        const component = TestBed.createComponent(ScoreSheetsComponent).componentInstance;
        component.updateValue(0, 0, 10);
        component.updateOutcome(0, 'escaped');
        expect(component.validScores).toBeNull();
        await component.saveGame();
        expect(records.saveScoreSheetGame).not.toHaveBeenCalled();
        component.updateOutcome(1, 'lost');
        expect(component.validScores).not.toBeNull();
      });
    }

    it('allows selecting a player from a hidden slot without duplicating them when restored', () => {
      const component = TestBed.createComponent(ScoreSheetsComponent).componentInstance;
      const minimum = SCORE_SHEETS[slug].minPlayers;
      component.updateCount(minimum + 1);
      component.selectSavedPlayer(minimum, 'saved');
      component.updateCount(minimum);
      expect(component.selectedByAnotherPlayer(0, 'saved')).toBeFalse();
      component.selectSavedPlayer(0, 'saved');
      component.updateCount(minimum + 1);
      expect(component.playerIds()[0]).toBe('saved');
      expect(component.playerIds()[minimum]).toBeNull();
    });
  });
}
