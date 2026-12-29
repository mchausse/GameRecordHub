import { Location } from '@angular/common';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { AppComponent } from '../../app.component';
import { routes } from '../../app.routes';
import { CastlesOfBurgundyService } from '../../features/castles-of-burgundy/castles-of-burgundy.service';
import { GAME_SLUGS } from '../../shared/games';
import { AdminAccessService } from '../analytics/admin-access.service';
import { AuthService } from '../auth/auth.service';
import { GameRecordsService } from '../games/game-records.service';
import { SavedPlayer } from '../players/player.models';
import { PlayersService } from '../players/players.service';
import { UNFINISHED_KEY, unfinishedStore } from './unfinished-store';

const DRAFT_KEY = 'game-record-hub-sign-in-draft';

describe('continuing unfinished games', () => {
  const user = signal<{ uid: string } | null>(null);
  let saved: SavedPlayer[];
  let records: jasmine.SpyObj<GameRecordsService>;
  let fixture: ComponentFixture<AppComponent>;
  let router: Router;

  beforeEach(() => {
    localStorage.removeItem(UNFINISHED_KEY);
    sessionStorage.removeItem(DRAFT_KEY);
    user.set(null);
    saved = [];
    records = jasmine.createSpyObj<GameRecordsService>('records', ['recentGames', 'saveRoundSheetGame']);
    records.recentGames.and.resolveTo([]);
    start();
  });

  afterEach(() => {
    localStorage.removeItem(UNFINISHED_KEY);
    sessionStorage.removeItem(DRAFT_KEY);
  });

  /** Opens the app, as after closing it: only what the browser stored is left. */
  function start(ready = Promise.resolve()): void {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        { provide: AuthService, useValue: {
          user, ready, busy: signal(false), initialized: signal(true), error: signal(null),
          signInWithGoogle: async () => { user.set({ uid: 'user-1' }); },
        } },
        { provide: AdminAccessService, useValue: { isAdmin: signal(false), check: async () => false } },
        { provide: GameRecordsService, useValue: records },
        { provide: PlayersService, useValue: { list: async () => saved } },
        { provide: CastlesOfBurgundyService, useValue: { loadDraft: async () => null } },
      ],
    });
    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
  }

  /** The first card of Fantasy Realms. */
  const card = '.suits button';
  const element = () => fixture.nativeElement as HTMLElement;
  const games = () => unfinishedStore.read()!;
  const scores = () => Array.from(element().querySelectorAll<HTMLInputElement>('.pad tbody input[type="number"]'));

  async function settle(): Promise<void> {
    for (let pass = 0; pass < 3; pass++) {
      await fixture.whenStable();
      fixture.detectChanges();
    }
  }

  async function open(url: string): Promise<void> {
    await router.navigateByUrl(url);
    await settle();
  }

  async function type(input: HTMLInputElement, value: string): Promise<void> {
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
  }

  async function click(selector: string): Promise<void> {
    element().querySelector<HTMLElement>(selector)!.click();
    await settle();
  }

  for (const slug of GAME_SLUGS) {
    it(`saves ${slug} automatically and continues it after reopening the app`, async () => {
      await open(`/games/${slug}`);
      expect(games()).withContext('before any score').toEqual([]);

      if (slug === 'lost-cities') await click('.numbers button');
      else if (slug === 'fantasy-realms') await click(card);
      else if (slug === 'belote' || slug === 'tarot') await type(scores()[0], '90');
      else await type(scores()[0], '4');
      expect(games().map((game) => game.slug)).toEqual([slug]);
      const state = games()[0].state;

      start();
      await open('/games');
      await click('.unfinished-game a');

      expect(router.url).toBe(`/games/${slug}?game=${games()[0].id}`);
      expect(games().length).toBe(1);
      expect(games()[0].state).toEqual(state);
      if (slug === 'lost-cities') expect(element().querySelector('.numbers button')!.classList).toContain('selected');
      else if (slug === 'fantasy-realms') expect(element().querySelector(card)!.getAttribute('aria-pressed')).toBe('true');
      else expect(scores()[0].value).toBe(slug === 'belote' || slug === 'tarot' ? '90' : '4');
    });
  }

  it('does not list a sheet with only names, or a field that was only selected', async () => {
    await open('/games/skyjo');
    await type(element().querySelector<HTMLInputElement>('input[maxlength="50"]')!, 'Ada');
    scores()[0].dispatchEvent(new Event('focus'));
    await settle();
    expect(games()).toEqual([]);
  });

  it('keeps several games apart, also of the same game', async () => {
    for (const [slug, score] of [['skyjo', '1'], ['skyjo', '2'], ['azul', '3']]) {
      await open(`/games/${slug}`);
      expect(scores()[0].value).toBe('0');
      await type(scores()[0], score);
      await open('/games');
    }
    expect(element().querySelectorAll('.unfinished-game').length).toBe(3);

    for (const [index, score] of ['1', '2', '3'].entries()) {
      const { slug, id } = games()[index];
      await open(`/games/${slug}?game=${id}`);
      expect(scores()[0].value).toBe(score);
      await open('/games');
    }
  });

  it('names the game in the address, so that reloading the page continues it', async () => {
    await open('/games/skyjo');
    await type(scores()[0], '5');
    const address = TestBed.inject(Location).path();
    expect(address).toBe(`/games/skyjo?game=${games()[0].id}`);

    start();
    await open(address);
    expect(scores()[0].value).toBe('5');
  });

  it('removes a game once it is saved to the history, but not when saving fails', async () => {
    user.set({ uid: 'user-1' });
    spyOn(console, 'error');
    records.saveRoundSheetGame.and.rejectWith(new Error('offline'));
    await open('/games/scattergories');
    await type(scores()[0], '9');
    await click('.complete-bar button.primary');
    expect(records.saveRoundSheetGame).toHaveBeenCalledTimes(1);
    expect(games().length).toBe(1);

    records.saveRoundSheetGame.and.resolveTo('saved');
    spyOn(router, 'navigateByUrl').and.resolveTo(true);
    await click('.complete-bar button.primary');
    expect(games()).toEqual([]);
  });

  it('opens a new sheet when the game in the address is gone or belongs to another game', async () => {
    await open('/games/skyjo?game=gone');
    expect(router.url).toBe('/games/skyjo');
    await type(scores()[0], '5');
    await open(`/games/azul?game=${games()[0].id}`);
    expect(router.url).toBe('/games/azul');
    expect(scores()[0].value).toBe('0');
  });

  it('hides the games of an account from everyone else, and keeps them for its return', async () => {
    user.set({ uid: 'user-1' });
    await open('/games/skyjo');
    await type(scores()[0], '5');
    const { id } = games()[0];
    user.set(null);
    await settle();
    expect(games().map((game) => [game.uid, game.state['names']])).toEqual([['user-1', jasmine.anything()]] as never);
    await type(scores()[0], '6');
    await open('/games');
    expect(element().querySelector('.unfinished')).toBeNull();
    await open(`/games/skyjo?game=${id}`);
    expect(router.url).toBe('/games/skyjo');

    user.set({ uid: 'user-1' });
    await open('/games');
    await click('.unfinished-game a');
    expect(scores()[0].value).toBe('5');
  });

  it('stays one game when the visitor signs in from the sheet', async () => {
    await open('/games/skyjo');
    await type(scores()[0], '5');
    const { id } = games()[0];
    await click('.sign-in-to-save');
    await click('.google-button');
    expect(scores()[0].value).toBe('5');
    await type(scores()[0], '6');
    expect(games().map((game) => [game.id, game.uid])).toEqual([[id, 'user-1']]);
  });

  it('follows saved players who were renamed or deleted in the meantime', async () => {
    const player = (id: string, name: string) => ({ id, name }) as SavedPlayer;
    user.set({ uid: 'user-1' });
    unfinishedStore.write([{ id: 'x', uid: 'user-1', slug: 'azul', updatedAt: 1, players: ['Ada', 'Bob'], state: {
      playerCount: 2, names: ['Ada', 'Bob', 'Player 3', 'Player 4'], playerIds: ['ada', 'bob', null, null],
    } }]);
    saved = [player('ada', 'Ada L.')];
    start();
    await open('/games/azul?game=x');
    expect(Array.from(element().querySelectorAll('.pad thead th'), (name) => name.textContent)).toEqual(['Ada L.', 'Bob']);
    expect(element().querySelectorAll<HTMLSelectElement>('.player-choice select')[1].value).toBe('');
  });

  it('saves scores entered before the account is known, then gives them to it', async () => {
    let signedIn!: () => void;
    start(new Promise<void>((resolve) => { signedIn = resolve; }));
    await open('/games/skyjo');
    await type(scores()[0], '5');
    expect(games().map(({ uid }) => uid)).toEqual([null]);
    user.set({ uid: 'user-1' });
    signedIn();
    await settle();
    expect(games().map(({ uid }) => uid)).toEqual(['user-1']);
  });

  it('discards a game only after confirmation', async () => {
    await open('/games/skyjo');
    await type(scores()[0], '5');
    await open('/games');
    const ask = spyOn(window, 'confirm').and.returnValue(false);
    await click('.unfinished-game button');
    expect(games().length).toBe(1);
    ask.and.returnValue(true);
    await click('.unfinished-game button');
    expect(games()).toEqual([]);
    expect(element().querySelector('.unfinished')).toBeNull();
  });

  it('keeps games while the app is open when the browser blocks storage', async () => {
    spyOn(console, 'error');
    const storage = (['getItem', 'setItem', 'removeItem'] as const)
      .map((method) => spyOn(Storage.prototype, method).and.throwError('Storage is blocked.'));
    await open('/games/skyjo');
    await type(scores()[0], '5');
    await open('/games');
    await click('.unfinished-game a');
    expect(scores()[0].value).toBe('5');
    storage.forEach((spy) => spy.and.callThrough());
  });

  it('starts without games when the stored ones cannot be read', () => {
    spyOn(console, 'error');
    for (const text of ['{', '{"version":0,"games":[{}]}', '{"version":1}']) {
      localStorage.setItem(UNFINISHED_KEY, text);
      expect(unfinishedStore.read()).toEqual([]);
    }
  });
});
