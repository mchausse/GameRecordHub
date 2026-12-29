import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { GameRecordsService } from '../../core/games/game-records.service';
import { PlayersService } from '../../core/players/players.service';
import { SCORE_SHEETS, ScoreSheetSlug, scoreSheetIssue } from './score-sheets.models';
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

describe('score sheets with a calculator', () => {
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
    const element = fixture.nativeElement as HTMLElement;
    const fill = async (label: string, value: number) => {
      const input = element.querySelector<HTMLInputElement>(`.pad input[aria-label="${label}"]`)!;
      expect(input).withContext(label).not.toBeNull();
      input.value = String(value);
      input.dispatchEvent(new Event('input'));
      await update();
    };
    const savedScores = async () => {
      await fixture.componentInstance.saveGame();
      expect(fixture.componentInstance.error()).toBeNull();
      return records.saveScoreSheetGame.calls.mostRecent().args[0].scores;
    };
    return { component: fixture.componentInstance, element, update, fill, savedScores };
  }

  for (let count = 1; count <= 4; count++) {
    it(`scores Harmonies both ways with ${count} players`, async () => {
      const { component, element, update, fill, savedScores } = await open('harmonies');
      component.updateCount(count);
      await update();
      expect(element.querySelectorAll('.setup select')).toHaveSize(2);
      await fill('Player 1, Mountain points', 12);
      expect(component.totals[0]).toBe(12);
      expect((await savedScores())[0]).toEqual({ values: [12, 0, 0, 0, 0, 0], tieBreak: 0 });

      component.updateCalculating(true);
      await update();
      expect(element.querySelectorAll('.setup select')).toHaveSize(3);
      expect(component.totals[0]).toBe(0);
      await fill('Player 1, Mountain points, Mountains 3 high', 2);
      await fill('Player 1, Water points, Tokens in the longest river', 5);
      await fill('Player 1, Animal points', 8);
      expect(component.totals[0]).toBe(33);
      const scores = await savedScores();
      expect(scores).toHaveSize(count);
      expect(scores[0].values).toEqual([14, 0, 0, 0, 11, 8]);
      expect(scoreSheetIssue('harmonies', scores)).toBeNull();

      component.updateChoice(0, 1);
      await update();
      expect(element.textContent).toContain('Islands separated by water');
      expect(component.totals[0]).toBe(47);
      component.updateCalculating(false);
      expect(component.totals[0]).toBe(20);
    });
  }

  it('only needs the entries that are in use', async () => {
    const { component, element, fill, update } = await open('harmonies');
    component.updateValue(0, 0, null);
    expect(component.totals).toEqual([null, 0]);
    component.updateCalculating(true);
    expect(component.totals).toEqual([0, 0]);
    component.updateInput(1, 1, null);
    expect(component.totals).toEqual([0, null]);
    expect(component.canSave).toBeFalse();
    component.updateInput(1, 1, 0);
    await update();
    await fill('Player 1, Tree points, Trees 1 high', 24);
    expect(component.totals).toEqual([null, 0]);
    expect(element.querySelector('.pad tfoot td')?.textContent).toBe('–');
  });

  it('scores Cascadia with the cards in play and compares habitats', async () => {
    const { component, element, update, fill, savedScores } = await open('cascadia');
    await fill('Player 1, Bear points', 19);
    await fill('Player 1, Largest forest habitat', 6);
    await fill('Player 2, Largest forest habitat', 4);
    // The four other habitats are level: 1 point each for both players.
    expect(component.totals).toEqual([19 + 6 + 2 + 4, 4 + 4]);
    component.updateCalculating(true);
    component.updateChoice(1, 2);
    await update();
    expect(element.querySelectorAll('.setup select')).toHaveSize(8);
    for (const size of [1, 2, 3]) await fill(`Player 1, Bear points, Groups of ${size}`, 1);
    expect(component.totals[0]).toBe(18 + 12);
    expect(scoreSheetIssue('cascadia', await savedScores())).toBeNull();
    component.updateChoice(0, 1);
    await update();
    expect(element.querySelectorAll('.setup select')).toHaveSize(3);
    expect(component.totals[0]).toBe(16 + 12);
    expect(scoreSheetIssue('cascadia', await savedScores())).toBeNull();
  });

  for (let count = 2; count <= 5; count++) {
    it(`scores three rounds of Sushi Go! with ${count} players`, async () => {
      const { component, element, update, fill, savedScores } = await open('sushi-go');
      component.updateCount(count);
      component.updateCalculating(true);
      await update();
      await fill('Player 1, Round 1 points, Maki roll icons', 4);
      await fill('Player 2, Round 1 points, Tempura', 2);
      element.querySelectorAll<HTMLButtonElement>('.tabs button')[2].click();
      await update();
      expect(element.querySelector('[aria-label="Player 1, Round 1 points, Maki roll icons"]')).toBeNull();
      await fill('Player 2, Round 3 points, Squid nigiri on wasabi', 1);
      await fill('Player 1, Puddings', 2);
      const others = count === 2 ? 0 : Math.trunc(-6 / (count - 1));
      expect(component.totals).toEqual(Array.from({ length: count }, (_, player) => player === 0 ? 12 : (player === 1 ? 14 : 0) + others));
      expect(scoreSheetIssue('sushi-go', await savedScores())).toBeNull();
    });
  }

  it('takes the points of each Sushi Go! round without the cards', async () => {
    const { component, element, fill, savedScores } = await open('sushi-go');
    expect(Array.from(element.querySelectorAll('.setup option'), ({ textContent }) => textContent)).toContain('Calculate from the cards');
    expect(element.querySelector('.tabs')).toBeNull();
    for (const [round, points] of [12, 9, 15].entries()) await fill(`Player 1, Round ${round + 1} points`, points);
    await fill('Player 2, Round 1 points', 30);
    await fill('Player 1, Puddings', 1);
    expect(component.totals).toEqual([42, 30]);
    const scores = await savedScores();
    expect(scores[0]).toEqual({ values: [12, 9, 15, 1, 6], tieBreak: 1 });
    expect(scoreSheetIssue('sushi-go', scores)).toBeNull();
  });

  for (let count = 2; count <= 8; count++) {
    it(`adds the rounds and desserts of Sushi Go Party! with ${count} players`, async () => {
      const { component, update, fill, savedScores } = await open('sushi-go-party');
      component.updateCount(count);
      await update();
      for (const [round, points] of [14, -7, 20].entries()) await fill(`Player 1, Round ${round + 1} points`, points);
      await fill('Player 1, Dessert points', -6);
      await fill(`Player ${count}, Round 2 points`, 21);
      expect(component.result()).toBe('Match tied');
      await fill(`Player ${count}, Dessert cards`, 2);
      expect(component.totals).toEqual(Array.from({ length: count }, (_, player) => player === 0 || player === count - 1 ? 21 : 0));
      expect(component.result()).toBe(`Player ${count} wins`);
      expect(scoreSheetIssue('sushi-go-party', await savedScores())).toBeNull();
      await fill('Player 1, Round 1 points', -8);
      expect(component.canSave).toBeFalse();
    });
  }
});
