import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { GameRecordsService } from '../../core/games/game-records.service';
import { PlayersService } from '../../core/players/players.service';
import { ConcordiaComponent } from './concordia.component';

describe('ConcordiaComponent', () => {
  let fixture: ComponentFixture<ConcordiaComponent>;
  let component: ConcordiaComponent;
  let records: jasmine.SpyObj<GameRecordsService>;

  beforeEach(async () => {
    records = jasmine.createSpyObj<GameRecordsService>('GameRecordsService', ['saveConcordiaGame']);
    records.saveConcordiaGame.and.resolveTo('game');
    const players = jasmine.createSpyObj<PlayersService>('PlayersService', ['list']);
    players.list.and.resolveTo([{ id: 'ada', ownerUid: 'user', name: 'Ada', createdAt: new Date(), updatedAt: new Date() }]);
    const router = jasmine.createSpyObj<Router>('Router', ['navigateByUrl']);
    router.navigateByUrl.and.resolveTo(true);
    await TestBed.configureTestingModule({
      imports: [ConcordiaComponent],
      providers: [
        { provide: GameRecordsService, useValue: records },
        { provide: PlayersService, useValue: players },
        { provide: Router, useValue: router },
        { provide: AuthService, useValue: { user: signal({ uid: 'user' }), ready: Promise.resolve() } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(ConcordiaComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  for (const count of [2, 3, 4, 5]) {
    for (const mode of ['calculated', 'manual'] as const) {
      it(`saves ${count} players in ${mode} mode`, async () => {
        component.updatePlayerCount(count);
        component.selectSavedPlayer(0, 'ada');
        component.concordiaHolder.set(count - 1);
        component.praefectusHolder.set(0);
        component.scoringMode.set(mode);
        component.updateManual('vesta', 10);
        component.updateField('coins', 20);
        component.updateCards('vesta', 1);
        await component.saveGame();
        const game = records.saveConcordiaGame.calls.mostRecent().args[0];
        expect(game.scores.length).toBe(count);
        expect(game.playerIds[0]).toBe('ada');
        expect(game.scoringMode).toBe(mode);
        expect(game.totals[0]).toBe(mode === 'manual' ? 10 : 2);
        expect(game.totals[count - 1]).toBe(7);
        expect(game.scores[0].vesta).toBe(mode === 'manual' ? 10 : 2);
        expect(game.calculatedScores?.length).toBe(mode === 'calculated' ? count : undefined);
        if (mode === 'calculated') expect(game.calculatedScores?.[0].coins).toBe(20);
      });
    }
  }

  it('retains drafts when switching modes and clears removed card holders', () => {
    component.updateField('coins', 20);
    component.scoringMode.set('manual');
    component.updateManual('mars', 13);
    component.scoringMode.set('calculated');
    expect(component.scores()[0].coins).toBe(20);
    expect(component.manualScores()[0].mars).toBe(13);
    component.updatePlayerCount(5);
    component.currentPlayer.set(4);
    component.concordiaHolder.set(4);
    component.praefectusHolder.set(4);
    component.updatePlayerCount(2);
    expect(component.currentPlayer()).toBe(1);
    expect(component.concordiaHolder()).toBeNull();
    expect(component.praefectusHolder()).toBeNull();
  });

  it('clears numeric values on focus in both entry modes', async () => {
    component.updateField('coins', 20);
    fixture.detectChanges();
    await fixture.whenStable();
    let input = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('.fields input')!;
    input.dispatchEvent(new Event('focus'));
    expect(component.scores()[0].coins).toBe(0);
    component.scoringMode.set('manual');
    component.updateManual('vesta', 10);
    fixture.detectChanges();
    await fixture.whenStable();
    input = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('.fields input')!;
    input.dispatchEvent(new Event('focus'));
    expect(component.manualScores()[0].vesta).toBe(0);
  });

  it('rejects missing holders, too many houses and too many goods', async () => {
    await component.saveGame();
    expect(records.saveConcordiaGame).not.toHaveBeenCalled();
    component.concordiaHolder.set(0);
    component.praefectusHolder.set(1);
    component.updateGood('houses', 'brick', 15);
    component.updateGood('houses', 'food', 1);
    await component.saveGame();
    expect(records.saveConcordiaGame).not.toHaveBeenCalled();
    component.updateGood('houses', 'food', 0);
    component.updateGood('goods', 'brick', 12);
    component.updateGood('goods', 'food', 1);
    await component.saveGame();
    expect(records.saveConcordiaGame).not.toHaveBeenCalled();
  });

  it('requires unique saved players and every name before saving', async () => {
    component.updateName(0, ' ');
    await component.saveGame();
    expect(component.error()).toContain('every player name');
    component.selectSavedPlayer(0, 'ada');
    component.selectSavedPlayer(1, 'ada');
    expect(component.selectedByAnotherPlayer(0, 'ada')).toBeTrue();
    await component.saveGame();
    expect(component.error()).toContain('only once');
    component.selectSavedPlayer(1, '');
    expect(component.playerNames()[1]).toBe('Player 2');
    expect(records.saveConcordiaGame).not.toHaveBeenCalled();
  });

  it('names the winner once the Praefectus Magnus holder is known', () => {
    component.scoringMode.set('manual');
    component.updateManual('mars', 12);
    expect(component.categoryTotal('mars')).toBe(12);
    expect(component.winnerName()).toBeNull();
    component.praefectusHolder.set(1);
    expect(component.winnerName()).toBe('Player 1');
  });

  it('limits entries to the values the game allows', () => {
    component.updateField('provinces', 99);
    component.updateField('colonists', -1);
    component.updateField('coins', Number.NaN);
    expect(component.scores()[0]).toEqual(jasmine.objectContaining({ provinces: 12, colonists: 0, coins: 0 }));
  });

  it('reports a failed save without leaving the page', async () => {
    spyOn(console, 'error');
    records.saveConcordiaGame.and.rejectWith(new Error('offline'));
    component.concordiaHolder.set(0);
    component.praefectusHolder.set(1);
    await component.saveGame();
    expect(component.error()).toContain('Unable to save this game');
    expect(component.saving()).toBeFalse();
    expect(TestBed.inject(Router).navigateByUrl).not.toHaveBeenCalled();
  });

  it('keeps temporary names available when saved players cannot be loaded', async () => {
    const players = TestBed.inject(PlayersService) as jasmine.SpyObj<PlayersService>;
    players.list.and.rejectWith(new Error('offline'));
    await component.ngOnInit();
    expect(component.error()).toContain('Unable to load saved players');
  });
});
