import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { GameRecordsService } from '../../core/games/game-records.service';
import { PlayersService } from '../../core/players/players.service';
import { DominionComponent } from './dominion.component';

describe('DominionComponent', () => {
  const user = signal<{ uid: string } | null>({ uid: 'owner' });
  let records: jasmine.SpyObj<GameRecordsService>;
  let players: jasmine.SpyObj<PlayersService>;
  let component: DominionComponent;
  let fixture: ComponentFixture<DominionComponent>;

  beforeEach(async () => {
    user.set({ uid: 'owner' });
    records = jasmine.createSpyObj('records', ['saveDominionGame']);
    records.saveDominionGame.and.resolveTo('game');
    players = jasmine.createSpyObj('players', ['list']);
    players.list.and.resolveTo([{ id: 'ada', ownerUid: 'owner', name: 'Ada', createdAt: new Date(), updatedAt: new Date() }]);
    const router = jasmine.createSpyObj('router', ['navigateByUrl']);
    router.navigateByUrl.and.resolveTo(true);
    await TestBed.configureTestingModule({
      imports: [DominionComponent],
      providers: [
        { provide: AuthService, useValue: { user, ready: Promise.resolve() } },
        { provide: GameRecordsService, useValue: records },
        { provide: PlayersService, useValue: players },
        { provide: Router, useValue: router },
        { provide: ActivatedRoute, useValue: {} },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(DominionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  for (const count of [2, 3, 4]) {
    it(`keeps each of ${count} players' scores separate and saves them`, async () => {
      component.updatePlayerCount(count);
      component.selectSavedPlayer(0, 'ada');
      for (let i = 0; i < count; i++) {
        component.updateScore(i, 'estates', i + 1);
        component.updateScore(i, 'adjustment', -i);
        component.updateScore(i, 'provinces', i);
      }
      await component.saveGame();
      const saved = records.saveDominionGame.calls.mostRecent().args[0];
      expect(saved.playerNames[0]).toBe('Ada');
      expect(saved.playerIds[0]).toBe('ada');
      expect(saved.scores.map((score) => score.estates)).toEqual(Array.from({ length: count }, (_, i) => i + 1));
      expect(saved.totals).toEqual(Array.from({ length: count }, (_, i) => i * 6 + 1));
    });
  }

  it('rejects unsupported player counts', () => {
    expect(() => component.updatePlayerCount(1)).toThrowError('Invalid Dominion player count.');
    expect(() => component.updatePlayerCount(5)).toThrowError('Invalid Dominion player count.');
  });

  it('requires turns only for tied leaders before saving and resolves a shared win', async () => {
    await component.saveGame();
    expect(records.saveDominionGame).not.toHaveBeenCalled();
    expect(component.error()).toContain('Enter turns');
    component.updateScore(0, 'turns', 10);
    component.updateScore(1, 'turns', 10);
    expect(component.result()).toBe('Match tied');
    await component.saveGame();
    expect(records.saveDominionGame).toHaveBeenCalled();
  });

  it('rejects invalid scores and incomplete Gardens instead of silently saving', async () => {
    component.updateScore(1, 'gardens', 1);
    component.updateScore(1, 'deckSize', 0);
    await component.saveGame();
    expect(component.currentPlayer()).toBe(1);
    expect(component.error()).toContain('invalid');
    component.updateScore(1, 'deckSize', 10);
    component.updateScore(1, 'estates', 1.5);
    await component.saveGame();
    expect(records.saveDominionGame).not.toHaveBeenCalled();
  });

  it('keeps invalid input isolated by player and identifies the field when saving', async () => {
    component.updateScore(0, 'estates', null);
    fixture.detectChanges();
    component.currentPlayer.set(1);
    fixture.detectChanges();
    const panels = fixture.nativeElement.querySelectorAll('.score-panel') as NodeListOf<HTMLElement>;
    expect(panels[0].hidden).toBeTrue();
    expect(panels[1].querySelector('input')?.value).toBe('0');
    await component.saveGame();
    fixture.detectChanges();
    expect(component.currentPlayer()).toBe(0);
    expect(panels[0].querySelector('input')?.getAttribute('aria-invalid')).toBe('true');
    expect(panels[0].textContent).toContain('Enter a whole number');
  });

  it('rejects duplicate players and empty names', async () => {
    component.playerIds.set(['ada', 'ada', null, null]);
    await component.saveGame();
    expect(component.error()).toContain('only once');
    component.playerIds.set([null, null, null, null]);
    component.updateName(0, ' ');
    await component.saveGame();
    expect(component.error()).toContain('every player name');
  });

  it('clears saved player identities and blocks saving after an account switch', async () => {
    component.selectSavedPlayer(0, 'ada');
    user.set({ uid: 'another-owner' });
    fixture.detectChanges();
    expect(component.savedPlayers()).toEqual([]);
    expect(component.playerIds()[0]).toBeNull();
    expect(component.playerNames()[0]).toBe('Player 1');
    await component.saveGame();
    expect(records.saveDominionGame).not.toHaveBeenCalled();
    expect(component.error()).toContain('account changed');
  });

  async function recreate() {
    fixture = TestBed.createComponent(DominionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  }

  it('lets guests use temporary names without loading saved players', async () => {
    user.set(null);
    players.list.calls.reset();
    await recreate();
    expect(component.loaded()).toBeTrue();
    expect(players.list).not.toHaveBeenCalled();
  });

  it('keeps temporary names available when saved players cannot be loaded', async () => {
    players.list.and.rejectWith(new Error('offline'));
    await recreate();
    expect(component.error()).toContain('Unable to load saved players');
    expect(component.loaded()).toBeTrue();
  });

  it('ignores saved players from an account that changed while loading', async () => {
    players.list.and.callFake(async () => {
      user.set({ uid: 'another-owner' });
      return [{ id: 'private', ownerUid: 'owner', name: 'Private', createdAt: new Date(), updatedAt: new Date() }];
    });
    await recreate();
    expect(component.savedPlayers()).toEqual([]);
    expect(component.accountChanged()).toBeTrue();
  });

  it('names the winner and hides totals for invalid scores', () => {
    component.updateScore(1, 'provinces', 1);
    expect(component.result()).toBe('Player 2 wins');
    expect(component.playerTotal(1)).toBe(6);
    component.updateScore(1, 'provinces', null, true);
    expect(component.playerTotal(1)).toBeNull();
    expect(component.result()).toContain('invalid');
  });

  it('flags a deck smaller than its counted cards only when Gardens are scored', () => {
    component.updateScore(0, 'deckSize', 0);
    expect(component.deckTooSmall(0)).toBeFalse();
    component.updateScore(0, 'gardens', 1);
    expect(component.deckTooSmall(0)).toBeTrue();
    component.updateScore(0, 'deckSize', 40);
    expect(component.deckTooSmall(0)).toBeFalse();
    for (const field of ['curses', 'provinces', 'duchies', 'estates', 'deckSize', 'gardens'] as const) {
      component.updateScore(0, field, null);
      expect(component.deckTooSmall(0)).withContext(field).toBeFalse();
    }
  });

  it('prevents selecting a saved player twice and restores a temporary name', () => {
    component.selectSavedPlayer(0, 'ada');
    expect(component.selectedByAnotherPlayer(1, 'ada')).toBeTrue();
    expect(component.selectedByAnotherPlayer(0, 'ada')).toBeFalse();
    component.selectSavedPlayer(0, '');
    expect(component.playerIds()[0]).toBeNull();
    expect(component.playerNames()[0]).toBe('Player 1');
  });

  it('reports a failed save without leaving the page', async () => {
    spyOn(console, 'error');
    records.saveDominionGame.and.rejectWith(new Error('offline'));
    component.updateScore(0, 'provinces', 1);
    await component.saveGame();
    expect(component.error()).toContain('Unable to save this game');
    expect(component.saving()).toBeFalse();
    expect(TestBed.inject(Router).navigateByUrl).not.toHaveBeenCalled();
  });
});
