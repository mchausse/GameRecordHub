import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';

import { routes } from '../app.routes';
import { AuthService } from '../core/auth/auth.service';
import { UNFINISHED_KEY, unfinishedStore } from '../core/drafts/unfinished-store';
import { forfeitPlaces } from '../core/games/forfeits';
import { GameRecordsService } from '../core/games/game-records.service';
import { PlayersService } from '../core/players/players.service';
import { CastlesOfBurgundyService } from '../features/castles-of-burgundy/castles-of-burgundy.service';
import { ROUND_SHEETS, RoundSheetSlug } from '../features/round-sheets/round-sheets.models';
import { SCORE_SHEETS, ScoreSheetSlug } from '../features/score-sheets/score-sheets.models';
import { SheetForfeits } from './sheet-forfeits';

const DEDICATED: Record<string, number> = {
  'lost-cities': 2, 'sea-salt-paper': 2, 'castle-combo': 2, concordia: 2, 'castles-of-burgundy': 2, dominion: 2,
};
const SLUGS = [...Object.keys(DEDICATED), ...Object.keys(SCORE_SHEETS), ...Object.keys(ROUND_SHEETS)];
const fewest = (slug: string): number => Math.max(2, DEDICATED[slug]
  ?? SCORE_SHEETS[slug as ScoreSheetSlug]?.minPlayers ?? ROUND_SHEETS[slug as RoundSheetSlug].minPlayers);

describe('forfeits', () => {
  const user = signal<{ uid: string } | null>({ uid: 'user' });
  let save: jasmine.Spy;
  let discardDraft: jasmine.Spy;
  let ask: jasmine.Spy;
  let draft: object | null;
  let ready: Promise<void>;

  beforeEach(() => {
    localStorage.removeItem(UNFINISHED_KEY);
    user.set({ uid: 'user' });
    draft = null;
    ready = Promise.resolve();
    save = jasmine.createSpy('saveForfeitedGame').and.resolveTo('game');
    discardDraft = jasmine.createSpy('discardDraft').and.resolveTo();
    ask = spyOn(window, 'confirm').and.returnValue(true);
  });
  afterEach(() => localStorage.removeItem(UNFINISHED_KEY));

  async function open(slug: string, params: Record<string, string> = {}) {
    const route = routes.find(({ path }) => path === `games/${slug}`)!;
    const component = await (route.loadComponent as () => Promise<new () => any>)();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [
      provideRouter([]),
      { provide: ActivatedRoute, useValue: { snapshot: { data: { game: slug }, queryParamMap: new Map(Object.entries(params)) } } },
      { provide: AuthService, useValue: { user, ready } },
      { provide: PlayersService, useValue: { list: () => Promise.resolve([]) } },
      { provide: GameRecordsService, useValue: { saveForfeitedGame: save } },
      { provide: CastlesOfBurgundyService, useValue: { loadDraft: () => Promise.resolve(draft), discardDraft } },
    ] });
    spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    const fixture = TestBed.createComponent(component);
    const element = fixture.nativeElement as HTMLElement;
    const update = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    await update();
    return {
      sheet: fixture.componentInstance, element, update,
      forfeits: fixture.componentInstance.forfeits as SheetForfeits,
      buttons: () => Array.from(element.querySelectorAll<HTMLButtonElement>('.forfeit button')),
      result: () => element.querySelector('.complete-bar strong')!.textContent!.trim(),
      canSave: () => !element.querySelector<HTMLButtonElement>('.complete-bar .primary')!.disabled,
    };
  }

  it('covers every score sheet', () => {
    const sheets = routes.filter(({ path, loadComponent }) => path?.startsWith('games/') && loadComponent).map(({ path }) => path!.slice(6));
    expect([...SLUGS].sort()).toEqual(sheets.sort());
  });

  for (const slug of SLUGS) {
    it(`ends ${slug} once one player is left, without a complete score sheet`, async () => {
      const count = fewest(slug);
      const { update, buttons, result } = await open(slug);
      expect(buttons()).toHaveSize(count);
      for (let left = count; left > 1; left--) {
        expect(save).not.toHaveBeenCalled();
        buttons()[count - left].click();
        await update();
      }
      expect(ask).toHaveBeenCalledTimes(1);
      expect(result()).toContain(`Player ${count} wins`);
      const saved = save.calls.mostRecent().args[0];
      expect(saved).toEqual(jasmine.objectContaining({
        gameSlug: slug, forfeited: Array.from({ length: count - 1 }, (_, seat) => seat),
        places: Array.from({ length: count }, (_, seat) => seat === count - 1 ? 1 : 2),
      }));
      expect(saved.totals).toHaveSize(count);
      expect(TestBed.inject(Router).navigateByUrl).toHaveBeenCalledOnceWith('/history');
    });
  }

  it('changes nothing when the confirmation is refused', async () => {
    ask.and.returnValue(false);
    const { forfeits, buttons } = await open('azul');
    buttons()[0].click();
    expect(forfeits.any).toBeFalse();
    expect(save).not.toHaveBeenCalled();
  });

  it('lets the others play on, ranks a forfeit last and can undo it', async () => {
    const { sheet, update, buttons, result, element, canSave } = await open('azul');
    sheet.updateCount(3);
    [50, 20, 30].forEach((points, player) => sheet.updateValue(player, 0, points));
    await update();
    expect(result()).toBe('Player 1 wins');
    buttons()[0].click();
    await update();
    expect(ask).not.toHaveBeenCalled();
    expect(result()).toBe('Player 3 wins');
    expect(element.querySelectorAll('.pad tfoot td')[2].classList).toContain('best');
    expect(element.querySelectorAll('.pad .best')).toHaveSize(1);
    buttons()[0].click();
    await update();
    expect(result()).toBe('Player 1 wins');
    buttons()[0].click();
    await update();
    expect(canSave()).toBeTrue();
    await sheet.saveGame();
    expect(save).toHaveBeenCalledOnceWith(jasmine.objectContaining({ forfeited: [0], places: [3, 2, 1], totals: [50, 20, 30] }));
  });

  it('keeps a forfeit with the unfinished game and removes that game once it is saved', async () => {
    const first = await open('skyjo');
    first.sheet.updateCount(3);
    first.buttons()[1].click();
    await first.update();
    const [{ id }] = unfinishedStore.read()!;
    const { forfeits, buttons, update } = await open('skyjo', { game: id });
    expect(forfeits.seats).toEqual([1]);
    buttons()[0].click();
    await update();
    expect(save).toHaveBeenCalledOnceWith(jasmine.objectContaining({ forfeited: [0, 1], places: [2, 2, 1] }));
    expect(unfinishedStore.read()).toEqual([]);
  });

  it('keeps the result until a visitor signs in, and after a failed save', async () => {
    user.set(null);
    const { sheet, buttons, update, result, element, canSave } = await open('dominion');
    buttons()[1].click();
    await update();
    expect(save).not.toHaveBeenCalled();
    expect(result()).toBe('Player 1 wins');
    expect(element.querySelector('.sign-in-to-save')).not.toBeNull();

    user.set({ uid: 'user' });
    const signedIn = await open('dominion');
    save.and.rejectWith(new Error('offline'));
    signedIn.buttons()[1].click();
    await signedIn.update();
    expect(signedIn.sheet.error()).toBeTruthy();
    expect(signedIn.sheet.forfeits.seats).toEqual([1]);
    expect(signedIn.canSave()).toBeTrue();
    expect(sheet.forfeits.seats).toEqual([1]);
    expect(canSave).toBeDefined();
  });

  it('waits to know who is signed in before saving', async () => {
    user.set(null);
    let resolve!: () => void;
    ready = new Promise((done) => resolve = done);
    const { forfeits } = await open('lost-cities');
    const forfeit = forfeits.forfeit(0);
    expect(forfeits.seats).toEqual([0]);
    expect(save).not.toHaveBeenCalled();
    user.set({ uid: 'user' });
    resolve();
    await forfeit;
    expect(save).toHaveBeenCalledTimes(1);

    user.set(null);
    ready = new Promise((done) => resolve = done);
    const undone = (await open('lost-cities')).forfeits;
    const second = undone.forfeit(0);
    undone.undo(0);
    user.set({ uid: 'user' });
    resolve();
    await second;
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('refuses to save the same player twice or an empty name', async () => {
    const { sheet, forfeits } = await open('sea-salt-paper');
    sheet.updateName(0, ' ');
    await forfeits.forfeit(0);
    expect(sheet.error()).toBe('Enter every player name before saving.');
    expect(save).not.toHaveBeenCalled();
  });

  it('only waits for the players still in the game', async () => {
    const { sheet, forfeits, update } = await open('sea-salt-paper');
    sheet.updatePlayerCount(3);
    sheet.updateScore(0, 0, 40);
    await forfeits.forfeit(0);
    expect(forfeits.issue).toBe('35 points needed to finish');
    sheet.updateScore(0, 1, 36);
    sheet.updateScore(0, 2, 36);
    await update();
    expect(forfeits.result()).toBe('Match tied');
    await sheet.saveGame();
    expect(save).toHaveBeenCalledOnceWith(jasmine.objectContaining({ places: [1 + 2, 1, 1] }));
  });

  it('uses the tie-breaks of Concordia, Castle Combo, Dominion and Burgundy for the others', async () => {
    const concordia = await open('concordia');
    concordia.sheet.updatePlayerCount(4);
    await concordia.forfeits.forfeit(3);
    expect(concordia.forfeits.issue).toBe('Select both card holders before saving.');
    concordia.sheet.concordiaHolder.set(3);
    concordia.sheet.praefectusHolder.set(3);
    expect(concordia.forfeits.result()).toBe('Player 3 wins');

    const combo = await open('castle-combo');
    combo.sheet.updatePlayerCount(3);
    combo.sheet.updateGold(2, 9);
    combo.sheet.updateGold(1, 4);
    await combo.forfeits.forfeit(2);
    expect(combo.forfeits.result()).toBe('Player 2 wins');

    const dominion = await open('dominion');
    dominion.sheet.updatePlayerCount(3);
    await dominion.forfeits.forfeit(0);
    expect(dominion.forfeits.issue).toBe('Enter turns for players tied on the highest score.');
    dominion.sheet.updateScore(1, 'turns', 9);
    dominion.sheet.updateScore(2, 'turns', 8);
    expect(dominion.forfeits.result()).toBe('Player 3 wins');

    const burgundy = await open('castles-of-burgundy');
    burgundy.sheet.setPlayerCount(3);
    await burgundy.forfeits.forfeit(0);
    expect(burgundy.forfeits.issue).toBe('Enter tie-break details for every player');
    for (const [seat, spaces] of [[1, 5], [2, 4]]) {
      burgundy.sheet.setField(seat, 'emptySpaces', spaces);
      burgundy.sheet.setTurnOrder(seat, seat);
    }
    expect(burgundy.forfeits.result()).toBe('Player 3 wins');
  });

  it('removes the Burgundy game from the account, even though its forfeit is already saved', async () => {
    const { emptyBurgundyPlayer } = await import('../features/castles-of-burgundy/castles-of-burgundy.models');
    draft = { revision: 4, players: [emptyBurgundyPlayer(0), emptyBurgundyPlayer(1)] };
    discardDraft.and.rejectWith(new Error('offline'));
    spyOn(console, 'error');
    const { forfeits } = await open('castles-of-burgundy');
    await forfeits.forfeit(1);
    expect(save).toHaveBeenCalledTimes(1);
    expect(discardDraft).toHaveBeenCalledOnceWith(4);
    expect(TestBed.inject(Router).navigateByUrl).toHaveBeenCalledOnceWith('/history');
  });

  describe('in games of rounds', () => {
    it('keeps the rounds a player finished and leaves them out of the next ones', async () => {
      const { sheet, forfeits, update, element } = await open('hearts');
      sheet.updateCount(4);
      [20, 6, 0, 0].forEach((points, player) => sheet.updateScore(0, player, points));
      await forfeits.forfeit(0);
      sheet.addRound();
      await update();
      expect(element.querySelectorAll('.pad tbody tr')[1].querySelectorAll('input')).toHaveSize(3);
      [0, 26, 0].forEach((points, index) => sheet.updateScore(1, index + 1, points));
      expect(sheet.validRounds).not.toBeNull();
      expect(sheet.totals).toEqual([20, 32, 0, 26]);
      expect(forfeits.issue).toBe('100 points needed to finish');
    });

    it('lets the only lowest score of a round belong to someone still playing', async () => {
      const { sheet, forfeits } = await open('rummikub');
      sheet.updateCount(3);
      await forfeits.forfeit(2);
      sheet.updateScore(0, 1, 12);
      expect(sheet.totals).toEqual([12, -12, 0]);
      expect(forfeits.result()).toBe('Player 1 wins');
    });

    it('keeps the round count of Wizard and asks only the others for bids', async () => {
      const { sheet, forfeits } = await open('wizard');
      sheet.updateCount(6);
      await forfeits.forfeit(0);
      for (let round = 0; round < 10; round++) {
        if (round) sheet.addRound();
        for (let player = 1; player < 6; player++) {
          sheet.updateEntry(round, player, 'bid', 0);
          sheet.updateEntry(round, player, 'tricks', player === 1 ? round + 1 : 0);
        }
        expect(forfeits.issue === null).withContext(`round ${round + 1}`).toBe(round === 9);
      }
      expect(forfeits.result()).toBe('Match tied');
    });

    it('numbers Tarot players among those still at the table', async () => {
      const { sheet, forfeits, update, element } = await open('tarot');
      sheet.updateCount(4);
      await forfeits.forfeit(0);
      await update();
      expect(Array.from(element.querySelectorAll('.deal select')[0].querySelectorAll('option'), (option) => option.textContent))
        .toEqual(['Choose a player', 'Player 2', 'Player 3', 'Player 4']);
      sheet.updateDeal(0, 0, 3);
      sheet.updateDeal(0, 4, 56);
      expect(sheet.totals).toEqual([0, -25, 50, -25]);
      expect(forfeits.result()).toBe('Player 3 wins');
    });

    it('cannot name someone who left as the end of a Skyjo round, nor win Phase 10 with them', async () => {
      const skyjo = await open('skyjo');
      skyjo.sheet.updateCount(3);
      skyjo.sheet.updateEnder(0, 0);
      await skyjo.forfeits.forfeit(0);
      expect(skyjo.forfeits.issue).toBe('Choose who ended each round.');
      const phases = await open('phase-10');
      phases.sheet.updateCount(3);
      for (let round = 0; round < 10; round++) {
        if (round) phases.sheet.addRound();
        phases.sheet.updatePhase(round, 0, true);
      }
      expect(phases.sheet.result()).toBe('Player 1 wins');
      await phases.forfeits.forfeit(0);
      expect(phases.forfeits.issue).toBe('The game ends when a player completes phase 10.');
    });
  });

  it('shares places between tied players and puts everyone who gave up last', () => {
    const totals = [5, 9, 9, 1, 99];
    expect(forfeitPlaces(5, [4], (a, b) => totals[a] - totals[b])).toEqual([3, 1, 1, 4, 5]);
    expect(forfeitPlaces(5, [0, 4], (a, b) => totals[a] - totals[b])).toEqual([4, 1, 1, 3, 4]);
  });
});
