import { signal, Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';

import { CastleComboComponent } from '../../features/castle-combo/castle-combo.component';
import { CastlesOfBurgundyComponent } from '../../features/castles-of-burgundy/castles-of-burgundy.component';
import { emptyBurgundyPlayer } from '../../features/castles-of-burgundy/castles-of-burgundy.models';
import { CastlesOfBurgundyService } from '../../features/castles-of-burgundy/castles-of-burgundy.service';
import { ConcordiaComponent } from '../../features/concordia/concordia.component';
import { FantasyRealmsComponent } from '../../features/fantasy-realms/fantasy-realms.component';
import { DominionComponent } from '../../features/dominion/dominion.component';
import { LostCitiesComponent } from '../../features/lost-cities/lost-cities.component';
import { RoundSheetsComponent } from '../../features/round-sheets/round-sheets.component';
import { ScoreSheetsComponent } from '../../features/score-sheets/score-sheets.component';
import { SeaSaltPaperComponent } from '../../features/sea-salt-paper/sea-salt-paper.component';
import { AuthService } from '../auth/auth.service';
import { GameRecordsService } from '../games/game-records.service';
import { SavedPlayer } from './player.models';
import { PlayersService } from './players.service';
import { GUEST, TableService } from './table.service';

describe('TableService', () => {
  const user = signal<{ uid: string } | null>(null);
  const saved = ['ada', 'grace', 'mia', 'sam', 'zoe'].map((id) => ({ id, name: id.toUpperCase() })) as SavedPlayer[];
  const loadDraft = jasmine.createSpy('loadDraft');
  let players: jasmine.SpyObj<PlayersService>;
  let table: TableService;
  let game: string;

  beforeEach(async () => {
    sessionStorage.clear();
    user.set({ uid: 'owner' });
    loadDraft.and.resolveTo(null);
    players = jasmine.createSpyObj<PlayersService>('PlayersService', ['list']);
    players.list.and.resolveTo(saved);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { user, ready: Promise.resolve() } },
        { provide: PlayersService, useValue: players },
        { provide: GameRecordsService, useValue: {} },
        { provide: CastlesOfBurgundyService, useValue: { loadDraft } },
        { provide: ActivatedRoute, useValue: { snapshot: { get data() { return { game }; } } } },
      ],
    });
    table = TestBed.inject(TableService);
    await table.load();
  });

  function choose(...seats: string[]): void {
    seats.forEach((seat) => table.toggle(seat));
  }

  it('keeps the order players were chosen in and stops at ten', () => {
    choose('mia', GUEST, 'ada', 'sam', 'zoe', 'six', 'seven', 'eight', 'nine', 'ten', 'grace');
    expect(table.seats()).toEqual(['mia', GUEST, 'ada', 'sam', 'zoe', 'six', 'seven', 'eight', 'nine', 'ten']);
    choose('ada', 'grace');
    expect(table.seats()).toEqual(['mia', GUEST, 'sam', 'zoe', 'six', 'seven', 'eight', 'nine', 'ten', 'grace']);
  });

  it('keeps the table on reload, without players that no longer exist', async () => {
    choose('ada', GUEST, 'mia');
    players.list.and.resolveTo(saved.slice(1));
    await table.load();
    expect(table.seats()).toEqual([GUEST, 'mia']);
  });

  it('never shows one account the players of another', async () => {
    choose('ada');
    user.set({ uid: 'another' });
    expect(table.players()).toEqual([]);
    expect(table.seats()).toEqual([]);
    choose('ada');
    expect(table.seats()).toEqual([]);
    players.list.and.callFake(async () => {
      user.set(null);
      return saved;
    });
    await table.load();
    user.set({ uid: 'another' });
    expect(table.players()).toEqual([]);
    user.set(null);
    players.list.calls.reset();
    await table.load();
    expect(players.list).not.toHaveBeenCalled();
  });

  const sheets: Array<[string, Type<unknown>, number, number]> = [
    ['azul', ScoreSheetsComponent, 2, 4], ['harmonies', ScoreSheetsComponent, 1, 4], ['wingspan', ScoreSheetsComponent, 1, 5],
    ['clank-catacombs', ScoreSheetsComponent, 2, 4], ['castle-combo', CastleComboComponent, 1, 4],
    ['castles-of-burgundy', CastlesOfBurgundyComponent, 2, 4], ['concordia', ConcordiaComponent, 2, 5],
    ['dominion', DominionComponent, 2, 4], ['lost-cities', LostCitiesComponent, 2, 2], ['sea-salt-paper', SeaSaltPaperComponent, 2, 4],
    ['catan', ScoreSheetsComponent, 3, 6], ['zenith', ScoreSheetsComponent, 2, 2], ['mlem', ScoreSheetsComponent, 2, 5],
    ['7-wonders', ScoreSheetsComponent, 3, 7], ['7-wonders-duel', ScoreSheetsComponent, 2, 2], ['flip-7', RoundSheetsComponent, 3, 8],
    ['skyjo', RoundSheetsComponent, 2, 8], ['scattergories', RoundSheetsComponent, 2, 6],
    ['agricola', ScoreSheetsComponent, 1, 4], ['scythe', ScoreSheetsComponent, 1, 5], ['cascadia', ScoreSheetsComponent, 1, 4],
    ['sushi-go', ScoreSheetsComponent, 2, 5], ['sushi-go-party', ScoreSheetsComponent, 2, 8], ['fantasy-realms', FantasyRealmsComponent, 2, 6], ['skull-king', RoundSheetsComponent, 2, 8],
    ['wizard', RoundSheetsComponent, 3, 6], ['yahtzee', ScoreSheetsComponent, 1, 6], ['forest-shuffle', ScoreSheetsComponent, 2, 5],
    ['patchwork', ScoreSheetsComponent, 2, 2], ['6-nimmt', RoundSheetsComponent, 2, 10], ['tarot', RoundSheetsComponent, 3, 5],
    ['phase-10', RoundSheetsComponent, 2, 6], ['belote', RoundSheetsComponent, 2, 2],
  ];

  async function headings(sheet: Type<unknown>): Promise<Array<string | null>> {
    const fixture = TestBed.createComponent(sheet);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.pad thead th'), (name) => name.textContent);
  }

  for (const [slug, sheet, min, max] of sheets) {
    for (const count of [0, 1, 2, 3, 4, 5]) {
      it(`opens ${slug} with ${count} players at the table`, async () => {
        game = slug;
        const order = ['mia', GUEST, 'ada', 'sam', 'zoe'].slice(0, count);
        choose(...order);
        const expected = Array.from({ length: count ? Math.min(max, Math.max(min, count)) : Math.max(2, min) }, (_, index) =>
          order[index] && order[index] !== GUEST ? order[index].toUpperCase() : `Player ${index + 1}`);
        expect(await headings(sheet)).toEqual(expected);
      });
    }
  }

  it('leaves an unfinished Burgundy game as it was', async () => {
    choose('ada', 'mia');
    spyOn(window, 'confirm').and.returnValue(true);
    loadDraft.and.resolveTo({ players: [{ ...emptyBurgundyPlayer(0), name: 'Unfinished' }, emptyBurgundyPlayer(1)], revision: 1 });
    expect(await headings(CastlesOfBurgundyComponent)).toEqual(['Unfinished', 'Player 2']);
  });

  it('does not count seated players as unsaved Burgundy changes', async () => {
    choose('ada', 'mia', 'sam');
    const fixture = TestBed.createComponent(CastlesOfBurgundyComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.componentInstance.names).toEqual(['ADA', 'MIA', 'SAM']);
    expect(fixture.componentInstance.dirty()).toBeFalse();
  });
});
