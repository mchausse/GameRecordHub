import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { GameRecordsService } from '../../core/games/game-records.service';
import { PlayersService } from '../../core/players/players.service';
import { CastleComboComponent } from './castle-combo.component';

describe('CastleComboComponent', () => {
  let fixture: ComponentFixture<CastleComboComponent>;
  let component: CastleComboComponent;
  let records: jasmine.SpyObj<GameRecordsService>;
  let players: jasmine.SpyObj<PlayersService>;
  const authUser = signal<{ uid: string } | null>({ uid: 'user-1' });

  beforeEach(async () => {
    authUser.set({ uid: 'user-1' });
    records = jasmine.createSpyObj<GameRecordsService>('GameRecordsService', ['saveCastleComboGame']);
    records.saveCastleComboGame.and.resolveTo('castle-id');
    const router = jasmine.createSpyObj<Router>('Router', ['navigateByUrl']);
    router.navigateByUrl.and.resolveTo(true);
    players = jasmine.createSpyObj<PlayersService>('PlayersService', ['list']);
    players.list.and.resolveTo([
      { id: 'ada', ownerUid: 'user-1', name: 'Ada', createdAt: new Date(), updatedAt: new Date() },
    ]);

    await TestBed.configureTestingModule({
      imports: [CastleComboComponent],
      providers: [
        { provide: GameRecordsService, useValue: records },
        { provide: PlayersService, useValue: players },
        { provide: Router, useValue: router },
        { provide: AuthService, useValue: { user: authUser, ready: Promise.resolve() } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CastleComboComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('supports one to four players and always creates nine grid inputs', () => {
    for (const count of [1, 2, 3, 4]) {
      component.updatePlayerCount(count);
      fixture.detectChanges();
      expect(component.activeNames).toHaveSize(count);
      expect(fixture.nativeElement.querySelectorAll('.castle-grid input').length).toBe(9);
    }
    component.currentPlayer.set(3);
    component.updatePlayerCount(1);
    expect(component.currentPlayer()).toBe(0);
  });

  [1, 2, 3, 4].forEach((count) => {
    it(`clears scores and resources for each of ${count} players before saving`, async () => {
      component.updatePlayerCount(count);
      for (let player = 0; player < count; player++) {
        component.updateCardScore(player, 0, 12);
        component.updateKeys(player, 3);
        component.updateGold(player, 4);
      }
      fixture.detectChanges();
      await fixture.whenStable();
      for (let player = 0; player < count; player++) {
        component.currentPlayer.set(player);
        fixture.detectChanges();
        await fixture.whenStable();
        const host = fixture.nativeElement as HTMLElement;
        const inputs = [
          host.querySelector<HTMLInputElement>('.castle-grid input')!,
          ...Array.from(host.querySelectorAll<HTMLInputElement>('.extras input')),
        ];
        for (const input of inputs) {
          input.dispatchEvent(new Event('focus'));
          fixture.detectChanges();
          await fixture.whenStable();
          fixture.detectChanges();
          expect(input.value).toBe('');
          input.dispatchEvent(new Event('blur'));
          expect(input.value).toBe('0');
        }
        expect(component.scores()[player].cardScores[0]).toBe(0);
        expect(component.scores()[player].keys).toBe(0);
        expect(component.scores()[player].gold).toBe(0);
      }
      await component.saveGame();
      const saved = records.saveCastleComboGame.calls.mostRecent().args[0];
      expect(saved.scores.length).toBe(count);
      expect(saved.scores.every((score) => score.cardScores[0] === 0 && score.keys === 0 && score.gold === 0)).toBeTrue();
    });
  });

  it('clears temporary names and keeps typed replacements', async () => {
    await fixture.whenStable();
    const input = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('.name-row input')!;
    input.dispatchEvent(new Event('focus'));
    fixture.detectChanges();
    expect(input.value).toBe('');
    expect(component.playerNames()[0]).toBe('');
    input.value = 'Alex';
    input.dispatchEvent(new Event('input'));
    expect(component.playerNames()[0]).toBe('Alex');
  });

  it('accepts a negative card score after clearing', async () => {
    component.updateCardScore(0, 0, 12);
    fixture.detectChanges();
    await fixture.whenStable();
    const input = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('.castle-grid input')!;
    input.dispatchEvent(new Event('focus'));
    fixture.detectChanges();
    await fixture.whenStable();
    input.value = '-4';
    input.dispatchEvent(new Event('input'));
    expect(component.playerTotal(0)).toBe(-4);
    await component.saveGame();
    expect(records.saveCastleComboGame.calls.mostRecent().args[0].scores[0].cardScores[0]).toBe(-4);
  });

  it('clears an initial zero and saves a cleared score without requiring blur', async () => {
    component.updateCardScore(0, 0, 9);
    fixture.detectChanges();
    await fixture.whenStable();
    const inputs = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>('.castle-grid input');
    inputs[1].dispatchEvent(new Event('focus'));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(inputs[1].value).toBe('');
    inputs[1].dispatchEvent(new Event('blur'));
    inputs[0].dispatchEvent(new Event('focus'));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(inputs[0].value).toBe('');
    await component.saveGame();
    expect(records.saveCastleComboGame.calls.mostRecent().args[0].scores[0].cardScores[0]).toBe(0);
  });

  it('calculates card, Key, and Gold-tiebreak winners', () => {
    component.updatePlayerCount(2);
    component.updateCardScore(0, 0, 12);
    component.updateKeys(0, 3);
    component.updateCardScore(1, 8, 14);
    component.updateKeys(1, 1);
    component.updateGold(1, 2);

    expect(component.playerTotal(0)).toBe(15);
    expect(component.playerTotal(1)).toBe(15);
    expect(component.winnerName()).toBe('Player 2');
  });

  it('uses saved and temporary players while persisting every grid', async () => {
    component.updatePlayerCount(3);
    await component.ngOnInit();
    component.selectSavedPlayer(0, 'ada');
    component.updateName(1, 'Temporary');
    component.updateCardScore(0, 0, 5);
    component.updateCardScore(2, 8, 8);

    await component.saveGame();

    expect(records.saveCastleComboGame).toHaveBeenCalledWith(jasmine.objectContaining({
      playerNames: ['Ada', 'Temporary', 'Player 3'],
      playerIds: ['ada', null, null],
      totals: [5, 0, 8],
      scores: jasmine.arrayWithExactContents([
        jasmine.objectContaining({ cardScores: jasmine.arrayContaining([5]) }),
        jasmine.objectContaining({ cardScores: jasmine.arrayContaining([0]) }),
        jasmine.objectContaining({ cardScores: jasmine.arrayContaining([8]) }),
      ]),
    }));
    component.selectSavedPlayer(0, '');
    expect(component.playerIds()[0]).toBeNull();
    expect(component.selectedByAnotherPlayer(0, 'ada')).toBeFalse();
  });

  it('handles signed-out initialization and unavailable saved players', async () => {
    players.list.calls.reset();
    authUser.set(null);
    await component.ngOnInit();
    expect(players.list).not.toHaveBeenCalled();

    authUser.set({ uid: 'user-1' });
    players.list.and.rejectWith(new Error('failed'));
    await component.ngOnInit();
    expect(component.error()).toContain('Temporary names are still available');
  });

  it('rejects duplicate saved players and empty names', async () => {
    component.playerIds.set(['ada', 'ada', null, null]);
    await component.saveGame();
    expect(component.error()).toContain('only once');

    component.playerIds.set([null, null, null, null]);
    component.updateName(0, ' ');
    await component.saveGame();
    expect(component.error()).toContain('every player name');
  });

  it('normalizes score and resource values', () => {
    component.updateCardScore(0, 0, 12.6);
    component.updateCardScore(0, 1, Number.NaN);
    component.updateKeys(0, -4);
    component.updateGold(0, -2);

    expect(component.scores()[0].cardScores.slice(0, 2)).toEqual([13, 0]);
    expect(component.scores()[0].keys).toBe(0);
    expect(component.scores()[0].gold).toBe(0);
  });

  it('reports save failures', async () => {
    records.saveCastleComboGame.and.rejectWith('failed');

    await component.saveGame();

    expect(component.error()).toContain('Unable to save this game');
    expect(component.saving()).toBeFalse();
  });
});
