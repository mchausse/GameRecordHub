import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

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
    expect((fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('.score-panel input')?.value).toBe('9');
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
    it(`calculates final totals from the score track for ${count} players`, async () => {
      const fixture = TestBed.createComponent(CastlesOfBurgundyComponent);
      fixture.detectChanges();
      await fixture.whenStable();
      const component = fixture.componentInstance;
      component.setPlayerCount(count);
      for (let index = 0; index < count; index++) {
        component.currentPlayer.set(index);
        fixture.detectChanges();
        const element = fixture.nativeElement as HTMLElement;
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
        expect(element.querySelector('.score-panel header strong')?.textContent)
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
});
