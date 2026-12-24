import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { GameRecordsService } from '../../core/games/game-records.service';
import { PlayersService } from '../../core/players/players.service';
import { scoreSheetIssue, validScoreSheetScore } from '../score-sheets/score-sheets.models';
import { FantasyRealmsComponent } from './fantasy-realms.component';
import { REALM_CARDS, realmId } from './fantasy-realms.models';

describe('FantasyRealmsComponent', () => {
  let records: jasmine.SpyObj<GameRecordsService>;

  async function open() {
    records = jasmine.createSpyObj('GameRecordsService', ['saveScoreSheetGame']);
    records.saveScoreSheetGame.and.resolveTo('game');
    await TestBed.configureTestingModule({
      imports: [FantasyRealmsComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { user: signal({ uid: 'user' }), ready: Promise.resolve() } },
        { provide: PlayersService, useValue: { list: () => Promise.resolve([{ id: 'ada', name: 'Ada' }]) } },
        { provide: GameRecordsService, useValue: records },
      ],
    }).compileComponents();
    spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    const fixture = TestBed.createComponent(FantasyRealmsComponent);
    const update = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    await update();
    return { component: fixture.componentInstance, element: fixture.nativeElement as HTMLElement, update };
  }

  /** Deals the first cards of the deck, seven to each player. */
  function deal(component: FantasyRealmsComponent, count: number) {
    component.updateCount(count);
    for (let player = 0; player < count; player++) {
      component.player.set(player);
      REALM_CARDS.slice(player * 7, (player + 1) * 7).forEach(({ id }) => component.toggle(id));
    }
  }

  for (let count = 2; count <= 6; count++) {
    it(`scores and saves ${count} hands`, async () => {
      const { component, element, update } = await open();
      expect(component.result()).toBe('Choose 7 cards for each player.');
      await component.saveGame();
      expect(records.saveScoreSheetGame).not.toHaveBeenCalled();
      deal(component, count);
      component.selectSavedPlayer(1, 'ada');
      await update();
      expect(Array.from(element.querySelectorAll('.pad tfoot td'), (cell) => cell.textContent)).toEqual(component.totals.map(String));
      await component.saveGame();
      const saved = records.saveScoreSheetGame.calls.mostRecent().args[0];
      expect(saved.playerIds[1]).toBe('ada');
      expect(saved.scores).toHaveSize(count);
      expect(saved.scores.every((score) => validScoreSheetScore('fantasy-realms', score))).toBeTrue();
      expect(scoreSheetIssue('fantasy-realms', saved.scores)).toBeNull();
    });
  }

  it('taps cards into one hand at a time', async () => {
    const { component, element, update } = await open();
    const button = (name: string) => Array.from(element.querySelectorAll<HTMLButtonElement>('.suit button')).find((entry) => entry.textContent!.includes(name))!;
    button('Mountain').click();
    await update();
    expect(button('Mountain').getAttribute('aria-pressed')).toBe('true');
    expect(component.totals).toEqual([9, 0]);
    element.querySelectorAll<HTMLButtonElement>('.tabs button')[1].click();
    await update();
    expect(button('Mountain').disabled).toBeTrue();
    component.toggle(realmId('Mountain'));
    expect(component.hand.cards).toEqual([]);
    component.updateCount(3);
    component.player.set(2);
    component.toggle(realmId('Swamp'));
    component.updateCount(2);
    expect(component.player()).toBe(1);
    expect(component.holder(realmId('Swamp'))).toBe(-1);
    expect(() => component.updateCount(7)).toThrowError();
  });

  it('holds an 8th card only with Necromancer', async () => {
    const { component } = await open();
    deal(component, 2);
    component.player.set(0);
    expect(component.canTake(realmId('King'))).toBeFalse();
    expect(component.canTake(realmId('Necromancer'))).toBeTrue();
    component.toggle(realmId('Mountain'));
    component.toggle(realmId('Necromancer'));
    expect(component.canTake(realmId('King'))).toBeTrue();
  });

  it('offers the choices of the cards in hand', async () => {
    const { component, element, update } = await open();
    for (const name of ['Shapeshifter', 'Book of Changes', 'Knights', 'Smoke'] as const) component.toggle(realmId(name));
    await update();
    expect(element.querySelectorAll('.choices select')).toHaveSize(2);
    expect(component.totals[0]).toBe(15);
    component.updateChoice('shapeshifter', realmId('King'));
    component.updateChoice('bookCard', realmId('Knights'));
    component.updateHand({ bookSuit: 3 });
    await update();
    expect(element.querySelectorAll('.choices select')).toHaveSize(3);
    expect(component.totals[0]).toBe(50);
  });

  it('reports a failed save and repeated names', async () => {
    const { component } = await open();
    deal(component, 2);
    records.saveScoreSheetGame.and.rejectWith(new Error('failed'));
    spyOn(console, 'error');
    await component.saveGame();
    expect(component.error()).toContain('Unable to save this game');
    component.updateName(1, ' ');
    records.saveScoreSheetGame.calls.reset();
    await component.saveGame();
    expect(records.saveScoreSheetGame).not.toHaveBeenCalled();
  });
});
