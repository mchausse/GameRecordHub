import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';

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
      await TestBed.configureTestingModule({
        imports: [ScoreSheetsComponent],
        providers: [
          provideRouter([]),
          { provide: ActivatedRoute, useValue: { snapshot: { data: { game: slug } } } },
          { provide: AuthService, useValue: { user, ready: Promise.resolve() } },
          { provide: PlayersService, useValue: players },
          { provide: GameRecordsService, useValue: records },
        ],
      }).compileComponents();
      spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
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

    for (let count = SCORE_SHEETS[slug].minPlayers; count <= SCORE_SHEETS[slug].maxPlayers; count++) {
      it(`shows ${count} players side by side with their own totals`, async () => {
        const fixture = TestBed.createComponent(ScoreSheetsComponent);
        const component = fixture.componentInstance;
        component.updateCount(count);
        if (slug === 'clank-catacombs') component.scores().forEach((_, index) => component.updateOutcome(index, 'rescued'));
        fixture.detectChanges();
        await fixture.whenStable();
        const element = fixture.nativeElement as HTMLElement;
        const first = Array.from(element.querySelectorAll<HTMLInputElement>('.pad tbody tr:first-child input'));
        expect(first).toHaveSize(count);
        first.forEach((input, index) => {
          input.value = String(index + 1);
          input.dispatchEvent(new Event('input'));
        });
        fixture.detectChanges();
        expect(Array.from(element.querySelectorAll('.pad tfoot td'), (total) => total.textContent))
          .toEqual(Array.from({ length: count }, (_, index) => String(index + 1)));
        const ties = element.textContent!.includes('Used to break tied scores.');
        expect(ties).toBe(count > 1 && (slug === 'harmonies' || slug === 'wingspan'));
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

    it('rejects unsupported counts ', () => {
      const component = TestBed.createComponent(ScoreSheetsComponent).componentInstance;
      const { minPlayers, maxPlayers } = SCORE_SHEETS[slug];
      expect(() => component.updateCount(maxPlayers + 1)).toThrowError('Invalid player count.');
      expect(() => component.updateCount(minPlayers - 1)).toThrowError('Invalid player count.');
    });

    it('requires unique saved players and valid names before saving', async () => {
      const component = TestBed.createComponent(ScoreSheetsComponent).componentInstance;
      fillScores(component, 10, 12);
      component.updateName(0, ' ');
      await component.saveGame();
      expect(component.error()).toContain('every player name');
      component.updateName(0, 'Ada');
      component.playerIds.update((ids) => ids.map((id, index) => index < 2 ? 'ada' : id));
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
      for (const outcome of ['escaped', 'rescued'] as const) {
        it(`marks missing artifact points for a player who ${outcome}`, async () => {
          const fixture = TestBed.createComponent(ScoreSheetsComponent);
          const component = fixture.componentInstance;
          const artifacts = () => Array.from((fixture.nativeElement as HTMLElement)
            .querySelectorAll<HTMLInputElement>('.pad tbody tr:first-child input'), (input) => input.matches(':invalid'));
          component.updateOutcome(0, outcome);
          component.updateOutcome(1, 'lost');
          fixture.detectChanges();
          await fixture.whenStable();
          fixture.detectChanges();
          expect(artifacts()).toEqual([true, false]);
          expect(component.total(0)).toBeNull();
          component.updateValue(0, 0, 5);
          fixture.detectChanges();
          await fixture.whenStable();
          expect(artifacts()).toEqual([false, false]);
          expect(component.total(0)).not.toBeNull();
        });
      }

      it('rejects an unknown outcome', () => {
        const component = TestBed.createComponent(ScoreSheetsComponent).componentInstance;
        expect(() => component.updateOutcome(0, 'vanished' as never)).toThrowError('Invalid outcome.');
      });
    }
  });
}

describe('score sheets with their own rules', () => {
  let records: jasmine.SpyObj<GameRecordsService>;

  async function open(slug: ScoreSheetSlug) {
    records = jasmine.createSpyObj('GameRecordsService', ['saveScoreSheetGame']);
    records.saveScoreSheetGame.and.resolveTo('game');
    await TestBed.configureTestingModule({
      imports: [ScoreSheetsComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { data: { game: slug } } } },
        { provide: AuthService, useValue: { user: signal({ uid: 'user' }), ready: Promise.resolve() } },
        { provide: PlayersService, useValue: { list: () => Promise.resolve([]) } },
        { provide: GameRecordsService, useValue: records },
      ],
    }).compileComponents();
    spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    const fixture = TestBed.createComponent(ScoreSheetsComponent);
    const update = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    await update();
    return { component: fixture.componentInstance, element: fixture.nativeElement as HTMLElement, update };
  }

  it('moves Longest Road between players and waits for 10 points', async () => {
    const { component, element, update } = await open('catan');
    expect(component.playerCount()).toBe(3);
    const boxes = () => Array.from(element.querySelectorAll<HTMLInputElement>('.pad tbody tr:nth-child(4) input'));
    boxes()[0].click();
    await update();
    boxes()[1].click();
    await update();
    expect(boxes().map((box) => box.checked)).toEqual([false, true, false]);
    expect(component.totals).toEqual([0, 2, 0]);
    expect(component.result()).toBe('10 points needed to finish');
    await component.saveGame();
    expect(component.error()).toBe('10 points needed to finish');
    expect(records.saveScoreSheetGame).not.toHaveBeenCalled();
    component.updateValue(1, 1, 4);
    expect(component.result()).toBe('Player 2 wins');
    await component.saveGame();
    expect(records.saveScoreSheetGame).toHaveBeenCalled();
  });

  it('highlights the Zenith winner even with fewer discs', async () => {
    const { component, element, update } = await open('zenith');
    component.updateValue(1, 0, 2);
    component.updateValue(1, 1, 2);
    await update();
    expect(element.querySelectorAll('.pad .best')).toHaveSize(0);
    component.updateValue(0, 4, 3);
    await update();
    expect(component.result()).toBe('Player 1 wins');
    expect(element.querySelector('.pad .best')?.textContent).toBe('3');
  });

  it('highlights a 7 Wonders Duel supremacy instead of the most points', async () => {
    const { component, element, update } = await open('7-wonders-duel');
    component.updateValue(1, 0, 20);
    await update();
    expect(element.querySelector('.pad .best')?.textContent).toBe('20');
    component.updateHolder(0, 8, true);
    await update();
    expect(component.result()).toBe('Player 1 wins');
    expect(Array.from(element.querySelectorAll('.pad .best'), (total) => total.textContent)).toEqual(['0']);
  });

  it('gives the Ticket to Ride longest path to every tied player', async () => {
    const { component, element, update } = await open('ticket-to-ride');
    for (const box of Array.from(element.querySelectorAll<HTMLInputElement>('.pad tbody input[type="checkbox"]'))) box.click();
    await update();
    expect(component.totals).toEqual([10, 10]);
    element.querySelector<HTMLInputElement>('.pad tbody input[type="checkbox"]')!.click();
    await update();
    expect(component.totals).toEqual([0, 10]);
  });

  it('clears a zero on focus but keeps other values', async () => {
    const { component, element, update } = await open('hansa-teutonica');
    const input = element.querySelector<HTMLInputElement>('.pad tbody input')!;
    input.dispatchEvent(new Event('focus'));
    expect(input.value).toBe('');
    input.value = '12';
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
    await update();
    input.dispatchEvent(new Event('focus'));
    expect(input.value).toBe('12');
    input.dispatchEvent(new Event('blur'));
    expect(component.scores()[0].values[0]).toBe(12);
  });

  it('hides tie-breaks from solo games', async () => {
    const { component, element, update } = await open('dice-hospital');
    expect(element.querySelectorAll('.pad tbody tr')).toHaveSize(5);
    component.updateCount(1);
    await update();
    expect(element.querySelectorAll('.pad tbody tr')).toHaveSize(3);
    expect(component.result()).toBe('Solo score');
  });
});
