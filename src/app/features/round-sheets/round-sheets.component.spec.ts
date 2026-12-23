import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { GameRecordsService } from '../../core/games/game-records.service';
import { PlayersService } from '../../core/players/players.service';
import { RoundSheetsComponent } from './round-sheets.component';
import { RoundSheetSlug } from './round-sheets.models';

describe('RoundSheetsComponent', () => {
  let records: jasmine.SpyObj<GameRecordsService>;
  let list: jasmine.Spy;
  const user = signal<{ uid: string } | null>({ uid: 'user' });

  async function open(slug: RoundSheetSlug) {
    user.set({ uid: 'user' });
    records = jasmine.createSpyObj('GameRecordsService', ['saveRoundSheetGame']);
    records.saveRoundSheetGame.and.resolveTo('game');
    list = jasmine.createSpy('list').and.resolveTo([{ id: 'ada', name: 'Ada' }]);
    await TestBed.configureTestingModule({
      imports: [RoundSheetsComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { data: { game: slug } } } },
        { provide: AuthService, useValue: { user, ready: Promise.resolve() } },
        { provide: PlayersService, useValue: { list } },
        { provide: GameRecordsService, useValue: records },
      ],
    }).compileComponents();
    spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    const fixture = TestBed.createComponent(RoundSheetsComponent);
    const update = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    await update();
    return { component: fixture.componentInstance, element: fixture.nativeElement as HTMLElement, update };
  }

  for (let count = 2; count <= 8; count++) {
    it(`scores, doubles and saves Skyjo with ${count} players`, async () => {
      const { component, element, update } = await open('skyjo');
      component.updateCount(count);
      for (let player = 0; player < count; player++) component.updateScore(0, player, player === 0 ? 60 : 10 + player);
      expect(component.result()).toBe('Choose who ended each round.');
      component.updateEnder(0, 0);
      await update();
      expect(component.totals[0]).toBe(120);
      expect(element.querySelector('.doubled')?.textContent).toContain('120');
      expect(element.querySelector('.pad .best')?.textContent).toBe('11');
      expect(component.result()).toBe('Player 2 wins');
      component.selectSavedPlayer(1, 'ada');
      await component.saveGame();
      expect(records.saveRoundSheetGame).toHaveBeenCalledOnceWith(jasmine.objectContaining({
        gameSlug: 'skyjo', playerIds: Array.from({ length: count }, (_, index) => index === 1 ? 'ada' : null),
        roundScores: [{ scores: Array.from({ length: count }, (_, index) => index === 0 ? 60 : 10 + index), ender: 0 }],
      }));
    });
  }

  it('does not save Skyjo before 100 points, and accepts negative rounds', async () => {
    const { component } = await open('skyjo');
    component.updateScore(0, 0, -5);
    component.updateScore(0, 1, 40);
    component.updateEnder(0, 0);
    expect(component.totals).toEqual([-5, 40]);
    await component.saveGame();
    expect(component.error()).toBe('100 points needed to finish');
    component.addRound();
    component.updateScore(1, 1, 60);
    component.updateEnder(1, 1);
    expect(component.totals).toEqual([-5, 160]);
    expect(component.result()).toBe('Player 1 wins');
    component.updateScore(1, 1, null);
    expect(component.totals).toEqual([null, null]);
    expect(component.canSave).toBeFalse();
    expect(records.saveRoundSheetGame).not.toHaveBeenCalled();
  });

  it('forgets a round ender who leaves the table', async () => {
    const { component } = await open('skyjo');
    component.updateCount(3);
    component.updateEnder(0, 2);
    component.updateCount(2);
    expect(component.rounds()[0].ender).toBeNull();
    expect(() => component.updateCount(9)).toThrowError('Invalid player count.');
  });

  it('starts Scattergories with three rounds and reports ties', async () => {
    const { component, element, update } = await open('scattergories');
    expect(element.querySelectorAll('.pad tbody tr')).toHaveSize(3);
    expect(component.result()).toBe('Enter the points of each round.');
    component.updateScore(0, 0, 8);
    component.updateScore(1, 1, 8);
    expect(component.result()).toBe('Match tied');
    component.addRound();
    component.updateScore(3, 1, 1);
    await update();
    expect(component.result()).toBe('Player 2 wins');
    component.removeRound();
    expect(component.rounds()).toHaveSize(3);
    await component.saveGame();
    expect(records.saveRoundSheetGame).toHaveBeenCalled();
  });

  it('breaks a Flip 7 tie with another round', async () => {
    const { component } = await open('flip-7');
    expect(component.playerCount()).toBe(3);
    component.updateScore(0, 0, 100);
    expect(component.result()).toBe('200 points needed to finish');
    component.updateScore(0, 1, 100);
    component.addRound();
    component.updateScore(1, 0, 100);
    component.updateScore(1, 1, 100);
    expect(component.result()).toBe('Play another round to break the tie.');
    await component.saveGame();
    expect(records.saveRoundSheetGame).not.toHaveBeenCalled();
    component.addRound();
    component.updateScore(2, 1, 5);
    expect(component.result()).toBe('Player 2 wins');
    await component.saveGame();
    expect(records.saveRoundSheetGame).toHaveBeenCalled();
  });

  it('limits the number of rounds', async () => {
    const { component } = await open('scattergories');
    for (let index = 0; index < 30; index++) component.addRound();
    expect(component.rounds()).toHaveSize(20);
    for (let index = 0; index < 30; index++) component.removeRound();
    expect(component.rounds()).toHaveSize(1);
  });

  it('checks names and saved players, and reports failures', async () => {
    const { component } = await open('scattergories');
    spyOn(console, 'error');
    component.updateScore(0, 0, 5);
    component.updateName(0, ' ');
    await component.saveGame();
    expect(component.error()).toContain('every player name');
    component.updateName(0, 'Ada');
    component.playerIds.update((ids) => ids.map((id, index) => index < 2 ? 'ada' : id));
    await component.saveGame();
    expect(component.error()).toContain('only once');
    component.playerIds.update((ids) => ids.map(() => null));
    records.saveRoundSheetGame.and.rejectWith(new Error('offline'));
    await component.saveGame();
    expect(component.error()).toContain('Unable to save this game');
    expect(component.saving()).toBeFalse();
    list.and.rejectWith(new Error('offline'));
    await component.ngOnInit();
    expect(component.error()).toContain('Unable to load saved players');
    user.set(null);
    list.calls.reset();
    await component.ngOnInit();
    expect(list).not.toHaveBeenCalled();
  });
});
