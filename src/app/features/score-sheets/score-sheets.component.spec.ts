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
    let players: jasmine.SpyObj<PlayersService>;
    const user = signal<{ uid: string } | null>({ uid: 'user' });

    beforeEach(async () => {
      records = jasmine.createSpyObj('GameRecordsService', ['saveScoreSheetGame']);
      records.saveScoreSheetGame.and.resolveTo('game');
      user.set({ uid: 'user' });
      players = jasmine.createSpyObj('PlayersService', ['list']);
      players.list.and.resolveTo([]);
      const router = jasmine.createSpyObj('Router', ['navigateByUrl']);
      router.navigateByUrl.and.resolveTo(true);
      await TestBed.configureTestingModule({
        imports: [ScoreSheetsComponent],
        providers: [
          { provide: ActivatedRoute, useValue: { snapshot: { data: { game: slug } } } },
          { provide: Router, useValue: router },
          { provide: AuthService, useValue: { user, ready: Promise.resolve() } },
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

    function fillScores(component: ScoreSheetsComponent, first: number, second: number) {
      [first, second].forEach((value, index) => {
        component.updateValue(index, 0, value);
        if (slug === 'clank-catacombs') component.updateOutcome(index, 'rescued');
      });
    }

    it('loads saved players only for signed-in users and reports failures', async () => {
      user.set(null);
      await TestBed.createComponent(ScoreSheetsComponent).componentInstance.ngOnInit();
      expect(players.list).not.toHaveBeenCalled();
      user.set({ uid: 'user' });
      spyOn(console, 'error');
      players.list.and.rejectWith(new Error('offline'));
      const component = TestBed.createComponent(ScoreSheetsComponent).componentInstance;
      await component.ngOnInit();
      expect(component.error()).toContain('Unable to load saved players');
    });

    it('names the winner or reports a tie', () => {
      const component = TestBed.createComponent(ScoreSheetsComponent).componentInstance;
      fillScores(component, 10, 12);
      expect(component.result()).toBe('Player 2 wins');
      component.updateValue(1, 0, 10);
      expect(component.result()).toBe('Match tied');
      component.updateValue(1, 0, null);
      expect(component.result()).toContain('invalid');
    });

    it('rejects unsupported counts and moves off a removed player', () => {
      const component = TestBed.createComponent(ScoreSheetsComponent).componentInstance;
      const { minPlayers, maxPlayers } = SCORE_SHEETS[slug];
      expect(() => component.updateCount(maxPlayers + 1)).toThrowError('Invalid player count.');
      component.updateCount(maxPlayers);
      component.currentPlayer.set(maxPlayers - 1);
      component.updateCount(minPlayers);
      expect(component.currentPlayer()).toBe(minPlayers - 1);
    });

    it('requires unique saved players and valid names before saving', async () => {
      const component = TestBed.createComponent(ScoreSheetsComponent).componentInstance;
      fillScores(component, 10, 12);
      component.updateName(0, ' ');
      await component.saveGame();
      expect(component.error()).toContain('every player name');
      component.updateName(0, 'Ada');
      component.playerIds.update((ids) => ids.map((id, index) => index < 2 ? 'ada' : id));
      expect(component.selectedByAnotherPlayer(0, 'ada')).toBeTrue();
      await component.saveGame();
      expect(component.error()).toContain('only once');
      expect(records.saveScoreSheetGame).not.toHaveBeenCalled();
    });

    it('reports a failed save without leaving the page', async () => {
      spyOn(console, 'error');
      records.saveScoreSheetGame.and.rejectWith(new Error('offline'));
      const component = TestBed.createComponent(ScoreSheetsComponent).componentInstance;
      fillScores(component, 10, 12);
      await component.saveGame();
      expect(component.error()).toContain('Unable to save this game');
      expect(component.saving()).toBeFalse();
      expect(TestBed.inject(Router).navigateByUrl).not.toHaveBeenCalled();
    });

    if (slug === 'harmonies' || slug === 'wingspan') {
      it('breaks a tied score with the tie-break value', () => {
        const component = TestBed.createComponent(ScoreSheetsComponent).componentInstance;
        fillScores(component, 10, 10);
        component.updateTieBreak(0, 3);
        expect(component.result()).toBe('Player 1 wins');
        component.updateTieBreak(0, null);
        expect(component.total(0)).toBeNull();
      });
    }

    if (slug === 'clank-catacombs') {
      it('rejects an unknown outcome', () => {
        const component = TestBed.createComponent(ScoreSheetsComponent).componentInstance;
        expect(() => component.updateOutcome(0, 'vanished' as never)).toThrowError('Invalid outcome.');
      });
    }
  });
}
