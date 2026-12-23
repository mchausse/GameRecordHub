import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { PlayersService } from '../../core/players/players.service';
import { CastlesOfBurgundyComponent } from './castles-of-burgundy.component';
import { emptyBurgundyPlayer } from './castles-of-burgundy.models';
import { CastlesOfBurgundyService } from './castles-of-burgundy.service';

describe('CastlesOfBurgundyComponent', () => {
  const user = signal<{ uid: string } | null>({ uid: 'owner' });
  let records: jasmine.SpyObj<CastlesOfBurgundyService>;
  let savedPlayers: jasmine.SpyObj<PlayersService>;

  beforeEach(() => {
    localStorage.removeItem('game-record-hub-locale');
    user.set({ uid: 'owner' });
    records = jasmine.createSpyObj('records', ['loadDraft', 'saveDraft', 'complete', 'discardDraft']);
    savedPlayers = jasmine.createSpyObj('players', ['list']);
    records.loadDraft.and.resolveTo(null);
    records.saveDraft.and.resolveTo(1);
    savedPlayers.list.and.resolveTo([]);
    TestBed.configureTestingModule({
      imports: [CastlesOfBurgundyComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { user: user.asReadonly(), ready: Promise.resolve() } },
        { provide: CastlesOfBurgundyService, useValue: records },
        { provide: PlayersService, useValue: savedPlayers },
      ],
    });
  });

  afterEach(() => localStorage.removeItem('game-record-hub-locale'));

  const scoringFields = [
    { label: 'Score on the track before final scoring', points: 1 },
    { label: 'Unsold goods tiles', points: 1 },
    { label: 'Remaining Silverlings', points: 1 },
    { label: 'Remaining workers', points: 0.5 },
    { label: 'Tile 15: different sold goods types', points: 3 },
    { label: 'Tiles 16–23: matching buildings', points: 4 },
    { label: 'Tile 24: different animal types', points: 4 },
    { label: 'Tile 25: sold goods tiles', points: 1 },
    { label: 'Tile 26: colour bonus tiles', points: 2 },
  ];

  it('restores the previous running score as the score-track value and saves a correction', async () => {
    const players = [emptyBurgundyPlayer(0), { ...emptyBurgundyPlayer(1), running: 9 }];
    records.loadDraft.and.resolveTo({ players, revision: 2 });
    records.saveDraft.and.resolveTo(3);
    const fixture = TestBed.createComponent(CastlesOfBurgundyComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    expect(component.players()[1].running).toBe(9);
    component.currentPlayer.set(1);
    fixture.detectChanges();
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('.score-panel:not([hidden]) input')?.value).toBe('9');
    component.setRunning(23);
    expect(component.players()[1].running).toBe(23);
    await component.saveDraft();
    expect(records.saveDraft).toHaveBeenCalledWith(component.players(), 2);
    expect(component.revision()).toBe(3);
    expect(component.dirty()).toBeFalse();
  });

  it('prevents saving invalid input and requires tie-break data for completion', async () => {
    spyOn(console, 'error');
    const fixture = TestBed.createComponent(CastlesOfBurgundyComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const component = fixture.componentInstance;
    component.setRunning(-1);
    await component.saveDraft();
    expect(records.saveDraft).not.toHaveBeenCalled();
    component.setRunning(0);
    await component.complete();
    expect(records.complete).not.toHaveBeenCalled();
    expect(component.error()).toContain('empty spaces');
  });

  [2, 3, 4].forEach((count) => {
    scoringFields.forEach(({ label, points }) => {
      it(`scores each increment of ${label} independently for ${count} players`, async () => {
        const fixture = TestBed.createComponent(CastlesOfBurgundyComponent);
        fixture.detectChanges();
        await fixture.whenStable();
        const component = fixture.componentInstance;
        component.setPlayerCount(count);
        fixture.detectChanges();
        await fixture.whenStable();
        const element = fixture.nativeElement as HTMLElement;

        for (let index = 0; index < count; index++) {
          component.currentPlayer.set(index);
          fixture.detectChanges();
          const panel = element.querySelector<HTMLElement>('.score-panel:not([hidden])')!;
          const input = [...panel.querySelectorAll('label')]
            .find((item) => item.textContent?.includes(label))!.querySelector('input')!;
          for (const value of [1, 2, index + 1]) {
            input.value = String(value);
            input.dispatchEvent(new Event('input'));
            fixture.detectChanges();
            expect(component.total(component.players()[index])).withContext(`${label}, player ${index + 1}, value ${value}`)
              .toBe(Math.floor(value * points));
            expect(panel.querySelector('header strong')?.textContent)
              .toContain(`${Math.floor(value * points)} points`);
          }
        }
        fixture.detectChanges();
        await fixture.whenStable();
        expect(component.players().map((player) => component.total(player)))
          .toEqual(Array.from({ length: count }, (_, index) => Math.floor((index + 1) * points)));
        for (let index = 0; index < count; index++) {
          component.currentPlayer.set(index);
          fixture.detectChanges();
          const panel = element.querySelector<HTMLElement>('.score-panel:not([hidden])')!;
          const input = [...panel.querySelectorAll('label')]
            .find((item) => item.textContent?.includes(label))!.querySelector('input')!;
          expect(input.value).withContext(`${label}, player ${index + 1}`).toBe(String(index + 1));
        }
      });
    });

    it(`calculates final totals from the score track for ${count} players`, async () => {
      const fixture = TestBed.createComponent(CastlesOfBurgundyComponent);
      fixture.detectChanges();
      await fixture.whenStable();
      const component = fixture.componentInstance;
      component.setPlayerCount(count);
      for (let index = 0; index < count; index++) {
        component.currentPlayer.set(index);
        fixture.detectChanges();
        const element = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.score-panel:not([hidden])')!;
        const input = (label: string, value: number) => {
          const field = [...element.querySelectorAll('label')]
            .find((item) => item.textContent?.includes(label))?.querySelector('input');
          expect(field).toBeTruthy();
          field!.value = String(value);
          field!.dispatchEvent(new Event('input'));
          fixture.detectChanges();
        };
        input('Score on the track before final scoring', 100 + index);
        input('Unsold goods tiles', index + 1);
        input('Remaining workers', 5);
        expect(element.querySelector('header strong')?.textContent)
          .toContain(String(103 + 2 * index));
      }
      const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
      expect(text).not.toContain('Scoring event');
      expect(text).not.toContain('Add points');
      expect(component.players().map((player) => component.total(player)))
        .toEqual(Array.from({ length: count }, (_, index) => 103 + 2 * index));
      await component.saveDraft();
      expect(records.saveDraft).toHaveBeenCalledWith(component.players(), null);
    });

    scoringFields.forEach(({ label, points }) => it(`keeps invalid ${label} on its own player with ${count} players`, async () => {
      const fixture = TestBed.createComponent(CastlesOfBurgundyComponent);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      fixture.componentInstance.setPlayerCount(count);
      fixture.detectChanges();
      await fixture.whenStable();
      const element = fixture.nativeElement as HTMLElement;
      const panels = element.querySelectorAll<HTMLElement>('.score-panel');
      const field = (panel: HTMLElement) => [...panel.querySelectorAll('label')]
        .find((item) => item.textContent?.includes(label))!.querySelector('input')!;
      const first = field(panels[0]);
      const second = field(panels[1]);
      const invalid = String(Number(first.max) + 1);
      first.value = invalid;
      first.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      expect(first.getAttribute('aria-invalid')).toBe('true');
      fixture.componentInstance.currentPlayer.set(1);
      fixture.detectChanges();
      await fixture.whenStable();
      expect(second.value).toBe('0');
      expect(first.value).toBe(invalid);
      expect(fixture.componentInstance.total(fixture.componentInstance.players()[1])).toBe(0);
      await fixture.componentInstance.saveDraft();
      fixture.detectChanges();
      expect(records.saveDraft).not.toHaveBeenCalled();
      expect(fixture.componentInstance.currentPlayer()).toBe(0);
      expect(fixture.componentInstance.error()).toContain('Player 1');
      expect(panels[0].hidden).toBeFalse();
      first.value = '1';
      first.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      expect(fixture.componentInstance.invalidFields().size).toBe(0);
      expect(first.getAttribute('aria-invalid')).toBeNull();
      expect(fixture.componentInstance.total(fixture.componentInstance.players()[0])).toBe(Math.floor(points));
      await fixture.componentInstance.saveDraft();
      expect(records.saveDraft).toHaveBeenCalledTimes(1);
    }));

    it(`shows an invalid tie-break field on the correct player before saving ${count}-player progress`, async () => {
      const fixture = TestBed.createComponent(CastlesOfBurgundyComponent);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      const component = fixture.componentInstance;
      component.setPlayerCount(count);
      component.currentPlayer.set(count - 1);
      fixture.detectChanges();
      await fixture.whenStable();
      const element = fixture.nativeElement as HTMLElement;
      const panel = element.querySelector<HTMLElement>('.score-panel:not([hidden])')!;
      const input = [...panel.querySelectorAll('label')]
        .find((item) => item.textContent?.includes('Empty estate spaces'))!.querySelector('input')!;
      input.value = '38';
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      component.currentPlayer.set(0);
      fixture.detectChanges();
      await component.saveDraft();
      fixture.detectChanges();
      expect(component.currentPlayer()).toBe(count - 1);
      expect(input.getAttribute('aria-invalid')).toBe('true');
      expect(panel.querySelector('.field-error')?.textContent).toContain('0 to 37');
      expect(records.saveDraft).not.toHaveBeenCalled();
      input.value = '';
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      expect(input.getAttribute('aria-invalid')).toBeNull();
      await component.saveDraft();
      expect(records.saveDraft).toHaveBeenCalledTimes(1);
    });

    it(`locates a cleared scoring input and saves after it is corrected for ${count} players`, async () => {
      const fixture = TestBed.createComponent(CastlesOfBurgundyComponent);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      const component = fixture.componentInstance;
      component.setPlayerCount(count);
      component.currentPlayer.set(count - 1);
      fixture.detectChanges();
      await fixture.whenStable();
      const element = fixture.nativeElement as HTMLElement;
      const panel = element.querySelector<HTMLElement>('.score-panel:not([hidden])')!;
      const input = [...panel.querySelectorAll('label')]
        .find((item) => item.textContent?.includes('Unsold goods tiles'))!.querySelector('input')!;
      input.value = '';
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      component.currentPlayer.set(0);
      fixture.detectChanges();
      await component.saveDraft();
      fixture.detectChanges();
      expect(component.currentPlayer()).toBe(count - 1);
      expect(input.value).toBe('');
      expect(input.getAttribute('aria-invalid')).toBe('true');
      expect(records.saveDraft).not.toHaveBeenCalled();
      await fixture.whenStable();
      expect(document.activeElement).toBe(input);
      input.value = '0';
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      await component.saveDraft();
      expect(records.saveDraft).toHaveBeenCalledTimes(1);
    });

    [
      ['fr-CA', 'Calculez votre score final.', 'Score sur la piste avant le décompte final'],
      ['es', 'Calcula tu puntuación final.', 'Puntuación del marcador antes del recuento final'],
      ['de', 'Berechne deine Endpunktzahl.', 'Punktestand auf der Leiste vor der Schlusswertung'],
    ].forEach(([locale, heading, label]) => {
      it(`shows end-game instructions in ${locale}`, async () => {
        TestBed.inject(I18nService).setLocale(locale);
        const fixture = TestBed.createComponent(CastlesOfBurgundyComponent);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
        const element = fixture.nativeElement as HTMLElement;
        expect(element.querySelector('h1')?.textContent).toContain(heading);
        expect(element.querySelector('.score-panel label')?.textContent).toContain(label);
      });
    });
  });

  it('does not expose the previous account after a switch', async () => {
    records.loadDraft.and.resolveTo({ players: [
      { ...emptyBurgundyPlayer(0), name: 'Private name' }, emptyBurgundyPlayer(1),
    ], revision: 1 });
    const fixture = TestBed.createComponent(CastlesOfBurgundyComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    user.set({ uid: 'another' });
    fixture.detectChanges();
    expect(fixture.componentInstance.loaded()).toBeFalse();
    expect(fixture.componentInstance.players()[0].name).not.toBe('Private name');
  });

  describe('drafts, players and completion', () => {
    const ada = { id: 'ada', ownerUid: 'owner', name: 'Ada', createdAt: new Date(), updatedAt: new Date() };

    async function create() {
      const fixture = TestBed.createComponent(CastlesOfBurgundyComponent);
      fixture.detectChanges();
      await fixture.whenStable();
      return fixture.componentInstance;
    }

    function resolveTieBreaks(component: CastlesOfBurgundyComponent) {
      component.players().forEach((_, index) => {
        component.currentPlayer.set(index);
        component.setRunning(10 * (index + 1));
        component.setTieField('emptySpaces', index);
        component.setTieField('finalTurnOrder', index + 1);
      });
    }

    it('lets guests score without loading account data, but not save', async () => {
      user.set(null);
      const component = await create();
      expect(component.loaded()).toBeTrue();
      expect(records.loadDraft).not.toHaveBeenCalled();
      await component.saveDraft();
      expect(records.saveDraft).not.toHaveBeenCalled();
      expect(component.error()).toContain('account changed');
    });

    it('reports a draft that cannot be loaded', async () => {
      spyOn(console, 'error');
      records.loadDraft.and.rejectWith(new Error('offline'));
      const component = await create();
      expect(component.loaded()).toBeFalse();
      expect(component.error()).toContain('Unable to load your saved game');
    });

    it('discards a loaded draft when the account changes during loading', async () => {
      spyOn(console, 'error');
      records.loadDraft.and.callFake(async () => {
        user.set({ uid: 'another' });
        return { players: [{ ...emptyBurgundyPlayer(0), name: 'Private name' }, emptyBurgundyPlayer(1)], revision: 1 };
      });
      const component = await create();
      expect(component.error()).toContain('account changed');
      expect(component.players()[0].name).not.toBe('Private name');
    });

    it('asks before leaving only when there are unsaved changes', async () => {
      const component = await create();
      const ask = spyOn(window, 'confirm').and.returnValue(false);
      const event = new Event('beforeunload', { cancelable: true }) as BeforeUnloadEvent;
      component.beforeUnload(event);
      expect(event.defaultPrevented).toBeFalse();
      expect(component.canLeave()).toBeTrue();
      expect(ask).not.toHaveBeenCalled();
      component.updateName(0, 'Ada');
      component.beforeUnload(event);
      expect(event.defaultPrevented).toBeTrue();
      expect(component.canLeave()).toBeFalse();
      ask.and.returnValue(true);
      expect(component.canLeave()).toBeTrue();
    });

    describe('with scores entered before signing in', () => {
      const entered = [{ ...emptyBurgundyPlayer(0), running: 42 }, emptyBurgundyPlayer(1)];
      const unfinished = [{ ...emptyBurgundyPlayer(0), running: 7 }, emptyBurgundyPlayer(1)];

      beforeEach(() => sessionStorage.setItem('game-record-hub-sign-in-draft', JSON.stringify({
        url: '/games/castles-of-burgundy', state: { players: entered, currentPlayer: 0 },
      })));
      afterEach(() => sessionStorage.removeItem('game-record-hub-sign-in-draft'));

      it('marks them as unsaved when the account has no unfinished game', async () => {
        const ask = spyOn(window, 'confirm');
        const component = await create();
        expect(component.players()[0].running).toBe(42);
        expect(component.dirty()).toBeTrue();
        expect(ask).not.toHaveBeenCalled();
      });

      it('replaces the unfinished game only after confirmation', async () => {
        records.loadDraft.and.resolveTo({ players: unfinished, revision: 3 });
        spyOn(window, 'confirm').and.returnValue(true);
        const component = await create();
        expect(component.players()[0].running).toBe(42);
        await component.saveDraft();
        expect(records.saveDraft).toHaveBeenCalledWith(component.players(), 3);
      });

      it('opens the unfinished game when replacing it is declined', async () => {
        records.loadDraft.and.resolveTo({ players: unfinished, revision: 3 });
        spyOn(window, 'confirm').and.returnValue(false);
        const component = await create();
        expect(component.players()[0].running).toBe(7);
        expect(component.revision()).toBe(3);
        expect(component.dirty()).toBeFalse();
      });
    });

    it('confirms before removing players and clears turn orders that no longer exist', async () => {
      const component = await create();
      const ask = spyOn(window, 'confirm').and.returnValue(false);
      component.setPlayerCount(5);
      expect(component.playerCount).toBe(2);
      component.setPlayerCount(4);
      component.setTieField('finalTurnOrder', 4);
      component.currentPlayer.set(3);
      component.setRunning(-1);
      component.setPlayerCount(2);
      expect(component.playerCount).toBe(4);
      ask.and.returnValue(true);
      component.setPlayerCount(2);
      expect(component.playerCount).toBe(2);
      expect(component.currentPlayer()).toBe(1);
      expect(component.players()[0].finalTurnOrder).toBeNull();
      expect(component.invalidFields().size).toBe(0);
    });

    it('selects each saved player once and can return to a temporary name', async () => {
      savedPlayers.list.and.resolveTo([ada]);
      const component = await create();
      component.selectSavedPlayer(0, 'ada');
      expect(component.players()[0]).toEqual(jasmine.objectContaining({ playerId: 'ada', name: 'Ada' }));
      expect(component.selectedByAnotherPlayer(1, 'ada')).toBeTrue();
      expect(component.selectedByAnotherPlayer(0, 'ada')).toBeFalse();
      component.selectSavedPlayer(1, 'ada');
      component.selectSavedPlayer(1, 'unknown');
      expect(component.players()[1].playerId).toBeNull();
      component.selectSavedPlayer(0, '');
      expect(component.players()[0]).toEqual(jasmine.objectContaining({ playerId: null, name: 'Player 1' }));
    });

    it('rejects empty names, long names and duplicate saved players', async () => {
      const component = await create();
      for (const name of [' ', 'x'.repeat(51)]) {
        component.updateName(0, name);
        await component.saveDraft();
        expect(component.error()).toContain('every player name');
      }
      component.players.update((players) => players.map((player) => ({ ...player, name: 'Ada', playerId: 'ada' })));
      await component.saveDraft();
      expect(component.error()).toContain('only once');
      expect(records.saveDraft).not.toHaveBeenCalled();
    });

    it('keeps unsaved changes when saving progress fails', async () => {
      spyOn(console, 'error');
      records.saveDraft.and.rejectWith(new Error('offline'));
      const component = await create();
      component.setRunning(5);
      await component.saveDraft();
      expect(component.error()).toContain('Unable to save progress');
      expect(component.dirty()).toBeTrue();
      expect(component.saving()).toBeFalse();
    });

    for (const count of [2, 3, 4]) {
      it(`completes a ${count}-player game and opens the history`, async () => {
        const navigate = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
        records.complete.and.resolveTo('game');
        const component = await create();
        component.setPlayerCount(count);
        expect(component.winnerName()).toBeNull();
        resolveTieBreaks(component);
        expect(component.winnerName()).toBe(`Player ${count}`);
        await component.complete();
        expect(records.complete).toHaveBeenCalledOnceWith(component.players(), null);
        expect(component.dirty()).toBeFalse();
        expect(navigate).toHaveBeenCalledOnceWith('/history');
      });
    }

    it('stays on the page when completing fails or the input is invalid', async () => {
      spyOn(console, 'error');
      const navigate = spyOn(TestBed.inject(Router), 'navigateByUrl');
      records.complete.and.rejectWith(new Error('offline'));
      const component = await create();
      component.updateName(0, '');
      await component.complete();
      expect(records.complete).not.toHaveBeenCalled();
      component.updateName(0, 'Ada');
      resolveTieBreaks(component);
      await component.complete();
      expect(component.error()).toContain('Unable to save this game');
      expect(component.dirty()).toBeTrue();
      expect(component.saving()).toBeFalse();
      expect(navigate).not.toHaveBeenCalled();
    });

    it('discards a game only after confirmation, deleting a saved draft', async () => {
      const ask = spyOn(window, 'confirm').and.returnValue(false);
      const component = await create();
      component.setRunning(5);
      await component.discard();
      expect(component.players()[0].running).toBe(5);
      ask.and.returnValue(true);
      await component.discard();
      expect(records.discardDraft).not.toHaveBeenCalled();
      expect(component.players()[0].running).toBe(0);
      await component.saveDraft();
      await component.discard();
      expect(records.discardDraft).toHaveBeenCalledOnceWith(1);
      expect(component.revision()).toBeNull();
      expect(component.message()).toContain('discarded');
    });

    it('keeps the game when discarding fails or the account has changed', async () => {
      spyOn(console, 'error');
      spyOn(window, 'confirm').and.returnValue(true);
      records.discardDraft.and.rejectWith(new Error('offline'));
      const component = await create();
      component.setRunning(5);
      await component.saveDraft();
      await component.discard();
      expect(component.error()).toContain('Unable to discard');
      expect(component.players()[0].running).toBe(5);
      expect(component.saving()).toBeFalse();
      records.discardDraft.calls.reset();
      user.set({ uid: 'another' });
      await component.discard();
      expect(records.discardDraft).not.toHaveBeenCalled();
    });
  });
});
