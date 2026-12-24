import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';

import { GameRecordsService, GameSlug, SavedGame } from '../../core/games/game-records.service';
import { PlayersService } from '../../core/players/players.service';
import { PlayerDetailComponent } from './player-detail.component';

describe('PlayerDetailComponent', () => {
  const player = { id: 'ada', ownerUid: 'user-1', name: 'Ada', createdAt: new Date(), updatedAt: new Date() };
  let players: jasmine.SpyObj<PlayersService>;
  let records: jasmine.SpyObj<GameRecordsService>;
  let playerId: string;

  beforeEach(async () => {
    playerId = 'ada';
    players = jasmine.createSpyObj<PlayersService>('PlayersService', ['list', 'rename']);
    records = jasmine.createSpyObj<GameRecordsService>('GameRecordsService', ['gamesForRatings']);
    players.list.and.resolveTo([player]);
    players.rename.and.resolveTo();
    records.gamesForRatings.and.resolveTo([]);
    await TestBed.configureTestingModule({
      imports: [PlayerDetailComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { get paramMap() { return convertToParamMap({ playerId }); } } } },
        { provide: PlayersService, useValue: players },
        { provide: GameRecordsService, useValue: records },
      ],
    }).compileComponents();
  });

  async function render() {
    const fixture = TestBed.createComponent(PlayerDetailComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('renders the selected player’s Elo, score, statistics and game link', async () => {
    records.gamesForRatings.and.resolveTo([{
      id: 'game-1', gameSlug: 'lost-cities', playerNames: ['Guest', 'Ada'], playerIds: [null, 'ada'],
      totals: { player1: 80, player2: 100 }, completedAt: new Date(), winnerPlayerId: 'ada',
    } as SavedGame]);
    const fixture = await render();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('h1')!.textContent).toContain('Ada');
    expect(page.querySelector('.summary')!.textContent).toContain('1019');
    expect(page.querySelector('.ratings')!.textContent).toContain('Lost Cities');
    expect(page.querySelector('.ratings')!.textContent).toContain('1019');
    expect(page.querySelector('.score')!.textContent).toContain('100');
    expect(page.querySelector('.game')!.getAttribute('href')).toBe('/history/game-1?player=1');
    expect(page.querySelector('.back')!.getAttribute('href')).toBe('/players');
  });

  const supported: Array<{ slug: GameSlug; counts: number[] }> = [
    { slug: 'lost-cities', counts: [2] },
    { slug: 'sea-salt-paper', counts: [2, 3, 4] },
    { slug: 'castle-combo', counts: [1, 2, 3, 4] },
    { slug: 'concordia', counts: [2, 3, 4, 5] },
    { slug: 'castles-of-burgundy', counts: [2, 3, 4] },
    { slug: 'dominion', counts: [2, 3, 4] },
    { slug: 'azul', counts: [2, 3, 4] },
    { slug: 'harmonies', counts: [1, 2, 3, 4] },
    { slug: 'wingspan', counts: [1, 2, 3, 4, 5] },
    { slug: 'clank-catacombs', counts: [2, 3, 4] },
  ];
  for (const { slug, counts } of supported) {
    for (const count of counts) {
      it(`shows the correct ${slug} score for ${count} players`, async () => {
        const totals = Array.from({ length: count }, (_, index) => (index + 1) * 10);
        const game = {
          id: 'saved', gameSlug: slug, playerNames: totals.map((_, index) => `Player ${index + 1}`),
          playerIds: totals.map((_, index) => index === count - 1 ? 'ada' : null),
          totals: slug === 'lost-cities' ? { player1: totals[0], player2: totals[1] } : totals,
          completedAt: new Date(), winnerPlayerId: 'ada',
        } as SavedGame;
        records.gamesForRatings.and.resolveTo([game]);
        const fixture = await render();
        const card = fixture.nativeElement.querySelector('.game') as HTMLAnchorElement;
        expect(card.querySelector('.score')!.textContent).toContain(String(count * 10));
        expect(card.getAttribute('href')).toBe(`/history/saved?player=${count - 1}`);
        if (count === 1) expect(fixture.nativeElement.querySelector('.ratings').textContent).toContain('No competitive games yet.');
      });
    }
  }

  it('shows empty states and renames the selected player', async () => {
    const fixture = await render();
    expect(fixture.nativeElement.querySelector('.history').textContent).toContain('has not appeared');
    expect(fixture.nativeElement.querySelector('.ratings').textContent).toContain('No competitive games yet.');
    players.list.and.resolveTo([{ ...player, name: 'Ada Lovelace' }]);
    const input = fixture.nativeElement.querySelector('#player-name') as HTMLInputElement;
    input.value = 'Ada Lovelace';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.edit-profile button') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(players.rename).toHaveBeenCalledWith('ada', 'Ada Lovelace');
    expect(fixture.nativeElement.querySelector('h1').textContent).toContain('Ada Lovelace');
  });

  it('shows an explicit missing profile state and a return link', async () => {
    playerId = 'missing';
    const fixture = await render();
    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain('Player not found.');
    expect(fixture.nativeElement.querySelector('.back').getAttribute('href')).toBe('/players');
  });

  it('surfaces loading and rename errors', async () => {
    players.list.and.rejectWith(new Error('failed'));
    const failed = await render();
    expect(failed.nativeElement.querySelector('[role=alert]').textContent).toContain('Unable to load');
    players.list.and.resolveTo([player]);
    const fixture = await render();
    // An unchanged name is not sent.
    await fixture.componentInstance.renamePlayer();
    expect(players.rename).not.toHaveBeenCalled();
    players.rename.and.rejectWith(new Error('failed'));
    fixture.componentInstance.draftName = 'Someone new';
    await fixture.componentInstance.renamePlayer();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain('Unable to rename');
    expect(fixture.componentInstance.saving()).toBeFalse();
  });
});
