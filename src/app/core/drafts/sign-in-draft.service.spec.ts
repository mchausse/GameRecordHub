import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';

import { AppComponent } from '../../app.component';
import { routes } from '../../app.routes';
import { CastlesOfBurgundyComponent } from '../../features/castles-of-burgundy/castles-of-burgundy.component';
import { emptyBurgundyPlayer } from '../../features/castles-of-burgundy/castles-of-burgundy.models';
import { CastlesOfBurgundyService } from '../../features/castles-of-burgundy/castles-of-burgundy.service';
import { AuthService } from '../auth/auth.service';
import { AdminAccessService } from '../analytics/admin-access.service';
import { GameRecordsService } from '../games/game-records.service';
import { PlayersService } from '../players/players.service';
import { SignInDraftService } from './sign-in-draft.service';

const KEY = 'game-record-hub-sign-in-draft';

const SHEETS = [
  'azul', 'castle-combo', 'castles-of-burgundy', 'clank-catacombs', 'concordia',
  'dominion', 'harmonies', 'lost-cities', 'sea-salt-paper', 'wingspan',
];

describe('keeping a score sheet through sign-in', () => {
  const user = signal<{ uid: string } | null>(null);
  let fixture: ComponentFixture<AppComponent>;
  let router: Router;

  beforeEach(() => {
    sessionStorage.removeItem(KEY);
    user.set(null);
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        { provide: AuthService, useValue: {
          user, ready: Promise.resolve(), busy: signal(false), initialized: signal(true), error: signal(null),
          signInWithGoogle: async () => { user.set({ uid: 'user-1' }); },
        } },
        { provide: AdminAccessService, useValue: { isAdmin: signal(false), check: async () => false } },
        { provide: GameRecordsService, useValue: {} },
        { provide: PlayersService, useValue: { list: async () => [] } },
        { provide: CastlesOfBurgundyService, useValue: { loadDraft: async () => null } },
      ],
    });
    router = TestBed.inject(Router);
    // The whole app, because its shell changes around the page when signing in.
    fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
  });

  afterEach(() => sessionStorage.removeItem(KEY));

  const element = () => fixture.nativeElement as HTMLElement;

  /** Lets loading finish, then lets ngModel write the loaded values into the inputs. */
  async function settle(): Promise<void> {
    for (let pass = 0; pass < 2; pass++) {
      await fixture.whenStable();
      fixture.detectChanges();
    }
    await fixture.whenStable();
  }

  async function open(slug: string): Promise<void> {
    await router.navigateByUrl(`/games/${slug}`);
    await settle();
  }

  function nameInput(): HTMLInputElement {
    return element().querySelector<HTMLInputElement>('input[maxlength="50"]')!;
  }

  async function enter(slug: string): Promise<void> {
    const name = nameInput();
    name.value = 'Ada';
    name.dispatchEvent(new Event('input', { bubbles: true }));
    if (slug === 'lost-cities') {
      element().querySelector<HTMLButtonElement>('.numbers button')!.click();
    } else {
      const score = element().querySelector<HTMLInputElement>('input[type="number"]')!;
      score.value = '4';
      score.dispatchEvent(new Event('input', { bubbles: true }));
    }
    await settle();
  }

  for (const slug of SHEETS) {
    it(`brings a visitor back to their ${slug} scores`, async () => {
      const confirmation = spyOn(window, 'confirm').and.returnValue(false);
      await open(slug);
      await enter(slug);

      element().querySelector<HTMLAnchorElement>('.sign-in-to-save')!.click();
      await settle();
      expect(router.url).toBe('/login');

      element().querySelector<HTMLButtonElement>('.google-button')!.click();
      await settle();

      expect(router.url).toBe(`/games/${slug}`);
      expect(nameInput().value).toBe('Ada');
      if (slug === 'lost-cities') {
        expect(element().querySelector('.numbers button')!.classList).toContain('selected');
      } else {
        expect(element().querySelector<HTMLInputElement>('input[type="number"]')!.value).toBe('4');
      }
      expect(confirmation).not.toHaveBeenCalled();
      expect(sessionStorage.getItem(KEY)).toBeNull();
    });
  }

  it('restores the scores when the visitor goes back without signing in', async () => {
    await open('wingspan');
    await enter('wingspan');
    await router.navigateByUrl('/login');
    await settle();
    await open('wingspan');

    expect(nameInput().value).toBe('Ada');
  });

  it('goes to the games page when the sheet was untouched', async () => {
    await open('wingspan');
    await router.navigateByUrl('/login');
    await settle();

    expect(TestBed.inject(SignInDraftService).returnUrl()).toBeNull();
  });

  it('does not keep a sheet that was opened while signed in', async () => {
    user.set({ uid: 'user-1' });
    await open('wingspan');
    await enter('wingspan');
    user.set(null);
    await router.navigateByUrl('/login');
    await settle();

    expect(sessionStorage.getItem(KEY)).toBeNull();
  });

  it('only restores a sheet on its own page', async () => {
    await open('wingspan');
    await enter('wingspan');
    await router.navigateByUrl('/login');
    await settle();
    await open('azul');

    expect(nameInput().value).toBe('Player 1');
    expect(TestBed.inject(SignInDraftService).returnUrl()).toBe('/games/wingspan');
  });

  it('ignores unreadable stored data', () => {
    const log = spyOn(console, 'error');
    sessionStorage.setItem(KEY, '{');

    expect(TestBed.inject(SignInDraftService).returnUrl()).toBeNull();
    expect(log).toHaveBeenCalled();
  });

  for (const slug of ['wingspan', 'castles-of-burgundy']) {
    it(`keeps ${slug} scores when browser storage is blocked`, async () => {
      const log = spyOn(console, 'error');
      const confirmation = spyOn(window, 'confirm').and.returnValue(false);
      await open(slug);
      await enter(slug);
      const storage = (['getItem', 'setItem', 'removeItem'] as const)
        .map((method) => spyOn(Storage.prototype, method).and.throwError('Storage is blocked.'));
      element().querySelector<HTMLAnchorElement>('.sign-in-to-save')!.click();
      await settle();
      expect(router.url).toBe('/login');
      element().querySelector<HTMLButtonElement>('.google-button')!.click();
      await settle();

      expect(router.url).toBe(`/games/${slug}`);
      expect(nameInput().value).toBe('Ada');
      expect(element().querySelector<HTMLInputElement>('input[type="number"]')!.value).toBe('4');
      expect(TestBed.inject(SignInDraftService).returnUrl()).toBeNull();
      expect(confirmation).not.toHaveBeenCalled();
      expect(log).toHaveBeenCalled();
      storage.forEach((spy) => spy.and.callThrough());
    });
  }

  for (const typed of ['9001', '1.5', '']) {
    it(`keeps a rejected Burgundy score of "${typed}" rejected after signing in`, async () => {
      const complete = jasmine.createSpy('complete').and.resolveTo();
      const saveDraft = jasmine.createSpy('saveDraft').and.resolveTo(1);
      Object.assign(TestBed.inject(CastlesOfBurgundyService), { complete, saveDraft });
      const score = () => element().querySelector<HTMLInputElement>('input[type="number"]')!;
      const type = async (value: string) => {
        score().value = value;
        score().dispatchEvent(new Event('input', { bubbles: true }));
        await settle();
      };
      await open('castles-of-burgundy');
      await type('42');
      await type(typed);
      element().querySelector<HTMLAnchorElement>('.sign-in-to-save')!.click();
      await settle();
      element().querySelector<HTMLButtonElement>('.google-button')!.click();
      await settle();

      const sheet = () => fixture.debugElement.query(By.directive(CastlesOfBurgundyComponent))
        .componentInstance as CastlesOfBurgundyComponent;
      expect(score().value).toBe(typed);
      expect(score().getAttribute('aria-invalid')).toBe('true');
      await sheet().saveDraft();
      await sheet().complete();
      expect(saveDraft).not.toHaveBeenCalled();
      expect(complete).not.toHaveBeenCalled();

      await type('43');
      expect(score().getAttribute('aria-invalid')).toBeNull();
      await sheet().saveDraft();
      expect(saveDraft.calls.mostRecent().args[0][0].running).toBe(43);
    });
  }

  it('drops a rejected score when the visitor opens their unfinished game instead', async () => {
    const saved = [emptyBurgundyPlayer(0), emptyBurgundyPlayer(1)];
    saved[0].running = 77;
    spyOn(window, 'confirm').and.returnValue(false);
    await open('castles-of-burgundy');
    const score = () => element().querySelector<HTMLInputElement>('input[type="number"]')!;
    score().value = '9001';
    score().dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
    element().querySelector<HTMLAnchorElement>('.sign-in-to-save')!.click();
    await settle();
    Object.assign(TestBed.inject(CastlesOfBurgundyService), { loadDraft: async () => ({ players: saved, revision: 3 }) });
    element().querySelector<HTMLButtonElement>('.google-button')!.click();
    await settle();

    expect(score().value).toBe('77');
    expect(score().getAttribute('aria-invalid')).toBeNull();
  });
});
