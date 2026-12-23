import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { signal } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';
import { GameRecordsService } from '../../core/games/game-records.service';
import { PlayersService } from '../../core/players/players.service';
import { LostCitiesComponent } from './lost-cities.component';

describe('LostCitiesComponent', () => {
  let fixture: ComponentFixture<LostCitiesComponent>;
  let component: LostCitiesComponent;
  let records: jasmine.SpyObj<GameRecordsService>;
  let savedPlayers: jasmine.SpyObj<PlayersService>;
  const authUser = signal<{ uid: string } | null>({ uid: 'test' });

  beforeEach(async () => {
    authUser.set({ uid: 'test' });
    records = jasmine.createSpyObj<GameRecordsService>('GameRecordsService', ['saveLostCitiesGame']);
    records.saveLostCitiesGame.and.resolveTo('game-id');
    savedPlayers = jasmine.createSpyObj<PlayersService>('PlayersService', ['list']);
    savedPlayers.list.and.resolveTo([
      { id: 'ada', name: 'Ada', ownerUid: 'test', createdAt: new Date(), updatedAt: new Date() },
      { id: 'grace', name: 'Grace', ownerUid: 'test', createdAt: new Date(), updatedAt: new Date() },
    ]);

    await TestBed.configureTestingModule({
      imports: [LostCitiesComponent],
      providers: [
        { provide: GameRecordsService, useValue: records },
        { provide: PlayersService, useValue: savedPlayers },
        provideRouter([]),
        { provide: AuthService, useValue: { user: authUser, ready: Promise.resolve() } },
      ],
    }).compileComponents();
    spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);

    fixture = TestBed.createComponent(LostCitiesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('toggles a card and recalculates the expedition score', () => {
    component.toggleValue('player1', 'red', 2);
    component.toggleValue('player1', 'red', 5);
    expect(component.score('player1', 'red')).toBe(-13);
    component.toggleValue('player1', 'red', 2);
    expect(component.score('player1', 'red')).toBe(-15);
  });

  it('clears temporary names on focus and saves replacements', async () => {
    await fixture.whenStable();
    const inputs = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>('.name-row input');
    inputs.forEach((input, index) => {
      input.dispatchEvent(new Event('focus'));
      fixture.detectChanges();
      expect(input.value).toBe('');
      expect(component.playerNames()[index]).toBe('');
      input.value = ['Alex', 'Sam'][index];
      input.dispatchEvent(new Event('input'));
    });
    await component.saveGame();
    expect(records.saveLostCitiesGame).toHaveBeenCalledWith(jasmine.objectContaining({
      playerNames: ['Alex', 'Sam'],
    }));
  });

  it('saves stable IDs alongside editable temporary names', async () => {
    await component.ngOnInit();
    component.selectSavedPlayer(0, 'ada');
    component.updateName(1, 'Temporary');

    await component.saveGame();

    expect(records.saveLostCitiesGame).toHaveBeenCalledWith(jasmine.objectContaining({
      playerNames: ['Ada', 'Temporary'],
      playerIds: ['ada', null],
    }));
  });

  it('supports temporary selection, duplicate rejection, and player loading failures', async () => {
    await component.ngOnInit();
    component.selectSavedPlayer(0, 'ada');
    component.selectSavedPlayer(0, '');
    expect(component.playerNames()[0]).toBe('Player 1');

    component.playerIds.set(['ada', 'ada']);
    await component.saveGame();
    expect(component.error()).toContain('only once');

    savedPlayers.list.and.rejectWith(new Error('failed'));
    await component.ngOnInit();
    expect(component.error()).toContain('Temporary names are still available');
  });

  it('keeps signed-out score entry independent from saved players', async () => {
    savedPlayers.list.calls.reset();
    authUser.set(null);

    await component.ngOnInit();

    expect(savedPlayers.list).not.toHaveBeenCalled();
  });

  it('switches rounds and shows every round total with the match total', () => {
    const element = fixture.nativeElement as HTMLElement;
    component.toggleValue('player1', 'red', 10);
    element.querySelectorAll<HTMLButtonElement>('.round-tabs button')[2].click();
    component.toggleValue('player1', 'red', 9);
    fixture.detectChanges();
    expect(component.currentRound()).toBe(2);
    const cells = (rows: string) => Array.from(element.querySelectorAll(rows), (cell) => cell.textContent?.trim());
    expect(cells('.pad tbody td')).toEqual(['-10', '0', '0', '0', '-11', '0']);
    expect(cells('.pad tfoot td')).toEqual(['-21', '0']);
    expect(element.querySelector('.complete-bar strong')?.textContent).toBe('Player 2 is leading');
  });

  it('applies the investment multiplier', () => {
    component.toggleValue('player2', 'blue', 7);
    component.toggleValue('player2', 'blue', 8);
    component.toggleValue('player2', 'blue', 10);
    component.setInvestments('player2', 'blue', 2);
    expect(component.score('player2', 'blue')).toBe(15);
  });

  it('keeps rounds independent', () => {
    component.toggleValue('player1', 'green', 10);
    component.selectRound(1);
    expect(component.score('player1', 'green')).toBe(0);
    component.toggleValue('player1', 'green', 8);
    component.selectRound(0);
    expect(component.score('player1', 'green')).toBe(-10);
  });

  it('uses five expeditions by default and displays white instead of purple', () => {
    const rows = fixture.nativeElement.querySelectorAll('.expedition-row');
    expect(component.expeditionCount()).toBe(5);
    expect(component.expeditions().map(({ id }) => id)).toContain('white');
    expect(component.expeditions().map(({ id }) => id)).not.toContain('purple');
    expect(rows.length).toBe(5);
    expect(fixture.nativeElement.querySelector('.expedition-row.white')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.expedition-row.purple')).toBeNull();
  });

  it('adds the purple expedition to scores in six-expedition mode', () => {
    component.toggleValue('player1', 'purple', 10);
    expect(component.roundTotal('player1')).toBe(0);

    component.selectExpeditionCount(6);
    fixture.detectChanges();

    expect(component.expeditions().map(({ id }) => id)).toContain('purple');
    expect(component.roundTotal('player1')).toBe(-10);
    expect(fixture.nativeElement.querySelectorAll('.expedition-row').length).toBe(6);
  });

  ([5, 6] as const).forEach((expeditionCount) => {
    it(`labels all score grids in ${expeditionCount}-lane mode`, () => {
      component.selectExpeditionCount(expeditionCount);
      fixture.detectChanges();
      const entries = fixture.nativeElement.querySelectorAll(
        '.expedition-row .player-entry',
      ) as NodeListOf<HTMLElement>;

      expect(entries.length).toBe(expeditionCount * 2);
      entries.forEach((entry, index) => {
        expect(entry.querySelector('.entry-head strong')?.textContent).toBe(index % 2 === 0 ? 'Player 1' : 'Player 2');
        expect(entry.querySelectorAll('.numbers button').length).toBe(9);
      });
    });
  });

  it('preserves purple entries while the six-lane mode is disabled', () => {
    component.selectExpeditionCount(6);
    component.toggleValue('player2', 'purple', 8);
    expect(component.roundTotal('player2')).toBe(-12);

    component.selectExpeditionCount(5);
    expect(component.roundTotal('player2')).toBe(0);

    component.selectExpeditionCount(6);
    expect(component.roundTotal('player2')).toBe(-12);
  });

  it('saves exactly three round totals', async () => {
    component.toggleValue('player1', 'yellow', 10);
    await component.saveGame();
    expect(records.saveLostCitiesGame.calls.mostRecent().args[0].rounds?.[0].player1.yellow.values).toEqual([10]);
    expect(records.saveLostCitiesGame).toHaveBeenCalledWith(jasmine.objectContaining({
      roundScores: jasmine.arrayWithExactContents([
        { player1: -10, player2: 0 },
        { player1: 0, player2: 0 },
        { player1: 0, player2: 0 },
      ]),
      expeditionCount: 5,
    }));
  });

  it('saves the selected expedition mode with six-lane totals', async () => {
    component.selectExpeditionCount(6);
    component.toggleValue('player2', 'purple', 10);
    await component.saveGame();

    expect(records.saveLostCitiesGame).toHaveBeenCalledWith(jasmine.objectContaining({
      expeditionCount: 6,
      totals: { player1: 0, player2: -10 },
    }));
  });

  it('does not save empty player names', async () => {
    component.updateName(0, ' ');

    await component.saveGame();

    expect(records.saveLostCitiesGame).not.toHaveBeenCalled();
    expect(component.error()).toContain('both player names');
  });

  it('surfaces a save error and clears the saving state', async () => {
    records.saveLostCitiesGame.and.rejectWith(new Error('Storage unavailable'));

    await component.saveGame();

    expect(component.error()).toBe('Unable to save this game.');
    expect(component.saving()).toBeFalse();
  });

  it('uses a fallback for non-Error save failures', async () => {
    records.saveLostCitiesGame.and.rejectWith('failed');

    await component.saveGame();

    expect(component.error()).toBe('Unable to save this game.');
  });
});
