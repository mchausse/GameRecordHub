import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { GameRecordsService, SavedGame } from '../../core/games/game-records.service';
import { emptyCastleComboScore } from '../castle-combo/castle-combo.models';
import { emptyBurgundyPlayer } from '../castles-of-burgundy/castles-of-burgundy.models';
import { emptyConcordiaManualScore, emptyConcordiaScore } from '../concordia/concordia.models';
import { RealmName, emptyHand, realmId, toHandInputs } from '../fantasy-realms/fantasy-realms.models';
import { emptyRound } from '../lost-cities/lost-cities.models';
import { GameDetailComponent } from './game-detail.component';
import { DominionScore } from '../dominion/dominion.models';
import { SCORE_SHEETS, ScoreSheetSlug } from '../score-sheets/score-sheets.models';

describe('GameDetailComponent', () => {
  const user = signal<{ uid: string } | null>({ uid: 'owner' });
  let records: jasmine.SpyObj<GameRecordsService>;
  let queryParams = convertToParamMap({});
  const base = { id: 'game', ownerUid: 'owner', playerNames: ['A', 'B'], winnerName: 'A',
    createdAt: new Date(), completedAt: new Date() };

  beforeEach(() => {
    user.set({ uid: 'owner' });
    queryParams = convertToParamMap({});
    records = jasmine.createSpyObj('records', ['game']);
    TestBed.configureTestingModule({
      imports: [GameDetailComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: {
          paramMap: { get: () => 'game' },
          get queryParamMap() { return queryParams; },
        } } },
        { provide: AuthService, useValue: { user: user.asReadonly(), ready: Promise.resolve() } },
        { provide: GameRecordsService, useValue: records },
      ],
    });
  });

  async function render(game: SavedGame) {
    records.game.and.resolveTo(game);
    const fixture = TestBed.createComponent(GameDetailComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  for (const slug of ['azul', 'harmonies', 'wingspan', 'clank-catacombs'] as ScoreSheetSlug[]) {
    const definition = SCORE_SHEETS[slug];
    for (let count = definition.minPlayers; count <= definition.maxPlayers; count++) {
      it(`shows saved ${slug} scoring details for ${count} players`, async () => {
        const names = Array.from({ length: count }, (_, index) => `Player ${index + 1}`);
        const scores = names.map((_, index) => ({
          values: definition.fields.map((__, field) => field === 0 ? index + 10 : 0), tieBreak: 0,
          ...(slug === 'clank-catacombs' ? { outcome: 'rescued' as const } : {}),
        }));
        queryParams = convertToParamMap({ player: String(count - 1) });
        const fixture = await render({
          ...base, gameSlug: slug, playerNames: names, playerIds: names.map(() => null), scores,
          totals: names.map((_, index) => index + 10), leaderIndex: count - 1,
          winnerIndex: count === 1 ? null : count - 1, winnerName: count === 1 ? 'Solo' : names[count - 1],
          winnerPlayerId: null,
        });
        expect(fixture.nativeElement.textContent).toContain(`${definition.fields[0].label}${count + 9}`);
        expect(fixture.nativeElement.querySelector('input, select')).toBeNull();
      });
    }
  }

  it('shows computed sheets and rounds as they were entered', async () => {
    const names = { playerIds: [null, null], winnerIndex: 0, winnerPlayerId: null };
    const catan = await render({ ...base, ...names, gameSlug: 'catan', leaderIndex: 0, totals: [10, 2],
      scores: [{ values: [2, 3, 0, 1, 0, 1], tieBreak: 1 }, { values: [2, 0, 0, 0, 0, 0], tieBreak: 0 }] });
    expect(catan.nativeElement.textContent).toContain('Longest RoadYes');
    expect(catan.nativeElement.textContent).toContain('Largest ArmyNo');
    const skyjo = await render({ ...base, ...names, winnerIndex: 1, gameSlug: 'skyjo', totals: [120, 20], roundScores: [{ scores: [60, 20], ender: 0 }] });
    expect(skyjo.nativeElement.querySelector('.detail-row').textContent.replace(/\s+/g, ' ')).toContain('Ended the round · 60 × 2');
    expect(skyjo.nativeElement.querySelector('.detail-row b').textContent).toBe('120');
    const scattergories = await render({ ...base, ...names, gameSlug: 'scattergories', totals: [9, 5], roundScores: [{ scores: [9, 5], ender: null }] });
    expect(scattergories.nativeElement.querySelector('.detail-row').textContent).toContain('9');
  });

  it('shows what calculated scores were worked out from', async () => {
    const names = { playerNames: ['A', 'B'], playerIds: [null, null], leaderIndex: 0, winnerIndex: 0, winnerPlayerId: null };
    const text = (fixture: { nativeElement: HTMLElement }) => fixture.nativeElement.querySelector('.sheet')!.textContent!.replace(/\s+/g, ' ');
    const inputs = [1, 0, 0, 2, ...Array(12).fill(0)];
    const harmonies = text(await render({ ...base, ...names, gameSlug: 'harmonies', totals: [14, 0],
      scores: [{ values: [14, 0, 0, 0, 0, 0], tieBreak: 0, inputs }, { values: [0, 0, 0, 0, 0, 0], tieBreak: 0, inputs }] }));
    expect(harmonies).toContain('Board sideSide B: islands');
    expect(harmonies).toContain('Mountains 3 high2');
    expect(harmonies).not.toContain('Mountains 1 high');
    const hand = toHandInputs({ ...emptyHand(), cards: ['Smoke', 'Shapeshifter', 'Book of Changes', 'Knights'].map((name) => realmId(name as RealmName)),
      shapeshifter: realmId('King'), bookCard: realmId('Knights'), bookSuit: 1 });
    const realms = text(await render({ ...base, ...names, gameSlug: 'fantasy-realms', totals: [23, 0],
      scores: [{ values: [23, 0, 0], tieBreak: 0, inputs: hand }, { values: [0, 0, 0], tieBreak: 0, inputs: hand }] }));
    expect(realms).toMatch(/Smoke ?Blanked ?0/);
    expect(realms).toMatch(/Shapeshifter ?= King ?0/);
    expect(realms).toMatch(/Knights ?→ Flood ?20/);
    const skull = text(await render({ ...base, ...names, gameSlug: 'skull-king', totals: [50, -10],
      roundScores: [{ scores: [50, -10], ender: null, entries: [{ bid: 1, tricks: 1, bonus: 30 }, { bid: 0, tricks: 0, bonus: 0 }] }] }));
    expect(skull).toContain('Bid: 1 · Tricks won: 1 · Bonus points: 30');
  });

  it('distinguishes winner names from solo and tie results', async () => {
    const game = {
      ...base, gameSlug: 'wingspan' as const, playerNames: ['Tie', 'Solo'], playerIds: [null, null],
      scores: [{ values: [10, 0, 0, 0, 0, 0], tieBreak: 0 }, { values: [0, 0, 0, 0, 0, 0], tieBreak: 0 }],
      totals: [10, 0], leaderIndex: 0, winnerIndex: 0, winnerName: 'Tie', winnerPlayerId: null,
    };
    const fixture = await render(game);
    expect(fixture.nativeElement.querySelector('.heading').textContent).toContain('Tie won');
  });

  for (const expeditionCount of [5, 6] as const) {
    it(`shows the correct Lost Cities cards for both players in ${expeditionCount}-expedition games`, async () => {
      const rounds = [emptyRound(), emptyRound(), emptyRound()];
      queryParams = convertToParamMap({ player: '1' });
      rounds[1].player2.yellow.values = [8, 10];
      rounds[1].player2.yellow.investments = 1;
      const fixture = await render({ ...base, gameSlug: 'lost-cities', expeditionCount, rounds,
        roundScores: [{ player1: 0, player2: 0 }, { player1: 0, player2: -4 }, { player1: 0, player2: 0 }],
        totals: { player1: 0, player2: -4 }, playerNames: ['A', 'B'] });
      fixture.componentInstance.round.set(1);
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('8, 10');
      expect(fixture.nativeElement.textContent).toContain('Investments: 1');
      expect(fixture.nativeElement.querySelectorAll('.detail-row').length).toBe(expeditionCount);
      expect(fixture.nativeElement.querySelector('input, select')).toBeNull();
    });
  }

  it('explains unavailable old Lost Cities scoring details', async () => {
    const fixture = await render({ ...base, gameSlug: 'lost-cities', playerNames: ['A', 'B'],
      roundScores: [{ player1: 10, player2: 0 }, { player1: 0, player2: 0 }, { player1: 0, player2: 0 }],
      totals: { player1: 10, player2: 0 } });
    expect(fixture.nativeElement.textContent).toContain('original scoring details were not saved');
    expect(fixture.nativeElement.textContent).toContain('Round 1: 10');
  });

  for (const count of [2, 3, 4]) {
    it(`shows all recorded Sea Salt & Paper rounds for ${count} players`, async () => {
      const names = Array.from({ length: count }, (_, i) => `Player ${i + 1}`);
      const values = names.map((_, i) => 40 + i);
      queryParams = convertToParamMap({ player: String(count - 1) });
      const fixture = await render({ ...base, playerNames: names, gameSlug: 'sea-salt-paper',
        roundScores: [values], totals: values, targetScore: 40 });
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.detail-row').textContent).toContain(String(values[count - 1]));
    });
  }

  for (const count of [1, 2, 3, 4]) {
    it(`shows the nine-card Castle Combo grid for ${count} players`, async () => {
      const names = Array.from({ length: count }, (_, i) => `Player ${i + 1}`);
      const scores = names.map((_, i) => ({ ...emptyCastleComboScore(), keys: i + 1, gold: i + 7 }));
      queryParams = convertToParamMap({ player: String(count - 1) });
      const fixture = await render({ ...base, playerNames: names, playerIds: names.map(() => null), gameSlug: 'castle-combo',
        scores, totals: scores.map((score) => score.keys), winnerPlayerId: null });
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelectorAll('.grid > div').length).toBe(9);
      expect(fixture.nativeElement.textContent).toContain(`Leftover Gold${count + 6}`);
    });
  }

  for (const count of [2, 3, 4]) {
    it(`shows the selected Dominion player's recorded cards for ${count} players`, async () => {
      const names = Array.from({ length: count }, (_, i) => `Player ${i + 1}`);
      const scores: DominionScore[] = names.map((_, i) => ({
        estates: i + 1, duchies: 0, provinces: 0, curses: 0, gardens: 1,
        deckSize: 20 + i, adjustment: -3, turns: null,
      }));
      queryParams = convertToParamMap({ player: String(count - 1) });
      const fixture = await render({
        ...base, gameSlug: 'dominion', playerNames: names, playerIds: names.map(() => null),
        scores, totals: scores.map((_, i) => i), turns: names.map(() => null), winnerIndex: 0, tied: false, winnerPlayerId: null,
      });
      expect(fixture.nativeElement.textContent).toContain(`Estates${count}`);
      expect(fixture.nativeElement.textContent).toContain(`Total cards in deck${19 + count}`);
      expect(fixture.nativeElement.textContent).toContain('Expansion points adjustment-3');
      expect(fixture.nativeElement.querySelector('input, select')).toBeNull();
    });
  }

  for (const count of [2, 3, 4, 5]) {
    for (const mode of ['manual', 'calculated'] as const) {
      it(`shows ${mode} Concordia for ${count} players`, async () => {
        const names = Array.from({ length: count }, (_, i) => `Player ${i + 1}`);
        const calculatedScores = names.map((_, i) => ({ ...emptyConcordiaScore(), coins: 20 + i }));
        queryParams = convertToParamMap({ player: String(count - 1) });
        const fixture = await render({ ...base, gameSlug: 'concordia', playerNames: names,
          playerIds: names.map(() => null), scoringMode: mode, scores: names.map(() => emptyConcordiaManualScore()),
          ...(mode === 'calculated' ? { calculatedScores } : {}), totals: names.map(() => 0),
          concordiaHolder: 0, praefectusHolder: 1, winnerIndex: 0, winnerPlayerId: null });
        fixture.detectChanges();
        expect(fixture.nativeElement.textContent).toContain('Points by deity');
        if (mode === 'calculated') expect(fixture.nativeElement.textContent).toContain(`Coins (sestertii)${19 + count}`);
        else expect(fixture.nativeElement.textContent).not.toContain('Coins (sestertii)');
      });
    }
  }

  it('shows saved deity totals for older calculated Concordia games without piece inputs', async () => {
    const fixture = await render({ ...base, gameSlug: 'concordia', playerIds: [null, null], scoringMode: 'calculated',
      scores: [{ ...emptyConcordiaManualScore(), vesta: 12 }, emptyConcordiaManualScore()], totals: [12, 0],
      concordiaHolder: 1, praefectusHolder: 0, winnerIndex: 0, winnerPlayerId: null });
    expect(fixture.nativeElement.textContent).toContain('original scoring details were not saved');
    expect(fixture.nativeElement.textContent).toContain('Vesta12');
  });

  for (const count of [2, 3, 4]) {
    it(`shows Burgundy bonuses and tie-break fields for ${count} players`, async () => {
      const scores = Array.from({ length: count }, (_, i) => ({
        ...emptyBurgundyPlayer(i), running: 100 + i, emptySpaces: i, finalTurnOrder: i + 1,
        finalScore: { ...emptyBurgundyPlayer(i).finalScore, unsoldGoods: i + 2 },
      }));
      queryParams = convertToParamMap({ player: String(count - 1) });
      const fixture = await render({ ...base, gameSlug: 'castles-of-burgundy', scores,
        playerNames: scores.map((score) => score.name), playerIds: scores.map(() => null),
        totals: scores.map((score) => score.running + score.finalScore.unsoldGoods),
        winnerIndex: count - 1, winnerPlayerId: null });
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain(`Unsold goods tiles${count + 1}`);
      expect(fixture.nativeElement.textContent).toContain(`Empty estate spaces${count - 1}`);
    });
  }

  it('clears private details on an account change', async () => {
    const fixture = await render({ ...base, gameSlug: 'sea-salt-paper', roundScores: [[40, 0]],
      totals: [40, 0], targetScore: 40 });
    user.set({ uid: 'other' });
    fixture.detectChanges();
    expect(fixture.componentInstance.game()).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Your account changed');
  });

  it('switches players using the score tabs', async () => {
    const fixture = await render({ ...base, gameSlug: 'sea-salt-paper', roundScores: [[40, 17]],
      totals: [40, 17], targetScore: 40 });
    const buttons = fixture.nativeElement.querySelectorAll('.player-tabs button') as NodeListOf<HTMLButtonElement>;
    buttons[1].click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.sheet h2').textContent).toBe('B');
    expect(fixture.nativeElement.querySelector('.detail-row').textContent).toContain('17');
    expect(buttons[1].getAttribute('aria-pressed')).toBe('true');
  });

  it('links back to the originating leaderboard', async () => {
    queryParams = convertToParamMap({ player: '1', from: 'leaderboard' });
    const fixture = await render({ ...base, gameSlug: 'sea-salt-paper', roundScores: [[40, 17]],
      totals: [40, 17], targetScore: 40 });
    const link = fixture.nativeElement.querySelector('.back') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('/leaderboards/sea-salt-paper');
    expect(link.textContent).toContain('Back to leaderboard');
    expect(fixture.componentInstance.player()).toBe(1);
  });

  for (const player of ['', '-1', '1.5', '2', 'abc', '999999999999999999999']) {
    it(`falls back safely for invalid player index "${player}"`, async () => {
      spyOn(console, 'warn');
      queryParams = convertToParamMap({ player });
      const fixture = await render({ ...base, gameSlug: 'sea-salt-paper', roundScores: [[40, 17]],
        totals: [40, 17], targetScore: 40 });
      expect(fixture.componentInstance.player()).toBe(0);
      expect(console.warn).toHaveBeenCalled();
    });
  }
});
