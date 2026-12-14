import { signal } from '@angular/core';
import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { GameRecordsService, LeaderboardEntry } from '../../core/games/game-records.service';
import { LeaderboardComponent } from './leaderboard.component';

describe('LeaderboardComponent', () => {
  const user = signal<{ uid: string } | null>({ uid: 'user-1' });
  let params: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  let records: jasmine.SpyObj<GameRecordsService>;
  const entry = (gameId: string, playerName: string, score: number): LeaderboardEntry => ({
    gameId, playerIndex: 0, playerName, score, completedAt: new Date('2026-01-01T12:00:00Z'),
  });

  beforeEach(() => {
    localStorage.removeItem('game-record-hub-locale');
    user.set({ uid: 'user-1' });
    params = new BehaviorSubject(convertToParamMap({ gameSlug: 'lost-cities' }));
    records = jasmine.createSpyObj<GameRecordsService>('GameRecordsService', ['leaderboard']);
    TestBed.configureTestingModule({
      imports: [LeaderboardComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { paramMap: params } },
        { provide: AuthService, useValue: { user: user.asReadonly() } },
        { provide: GameRecordsService, useValue: records },
      ],
    });
  });

  afterEach(() => localStorage.removeItem('game-record-hub-locale'));

  it('shares tied ranks without skipping the next rank', fakeAsync(() => {
    records.leaderboard.and.resolveTo([
      entry('1', 'Alex', 30), entry('2', 'Alex', 30), entry('3', 'Sam', 20),
      entry('4', 'Sam', 10), entry('5', 'Alex', 10), entry('6', 'Sam', 10),
      entry('7', 'Sam', 0), entry('8', 'Alex', -4), entry('9', 'Sam', -4),
    ]);
    const fixture = TestBed.createComponent(LeaderboardComponent);
    fixture.detectChanges();
    tick();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('h1')?.textContent).toContain('Lost Cities');
    const rows = Array.from(element.querySelectorAll('tbody tr'));
    expect(rows.map((row) => row.querySelector('td')?.textContent?.trim()))
      .toEqual(['1', '1', '2', '3', '3', '3', '4', '5', '5']);
    expect(rows.map((row) => row.querySelectorAll('td')[2].textContent?.trim()))
      .toEqual(['30', '30', '20', '10', '10', '10', '0', '-4', '-4']);
    expect(records.leaderboard).toHaveBeenCalledOnceWith('lost-cities');
    fixture.destroy();
  }));

  it('shows empty and error states independently from saved scores', fakeAsync(() => {
    records.leaderboard.and.resolveTo([]);
    const fixture = TestBed.createComponent(LeaderboardComponent);
    fixture.detectChanges();
    tick();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('No saved scores');
    records.leaderboard.and.rejectWith(new Error('offline'));
    spyOn(console, 'error');
    params.next(convertToParamMap({ gameSlug: 'concordia' }));
    tick();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent).toContain('Unable to load');
    expect((fixture.nativeElement as HTMLElement).querySelector('table')).toBeNull();
    fixture.destroy();
  }));

  it('links each entry to its game and player without affecting tied ranks', fakeAsync(() => {
    records.leaderboard.and.resolveTo([
      { ...entry('same-game', 'Alex', 30), playerIndex: 0 },
      { ...entry('same-game', 'Sam', 30), playerIndex: 1 },
      { ...entry('other-game', 'Sam', 20), playerIndex: 2 },
    ]);
    const fixture = TestBed.createComponent(LeaderboardComponent);
    fixture.detectChanges();
    tick();
    fixture.detectChanges();
    const links = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLAnchorElement>('tbody a'));
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/history/same-game?player=0&from=leaderboard',
      '/history/same-game?player=1&from=leaderboard',
      '/history/other-game?player=2&from=leaderboard',
    ]);
    fixture.destroy();
  }));

  it('does not request unknown games and refreshes when the route changes', fakeAsync(() => {
    records.leaderboard.and.resolveTo([entry('1', 'A', 1)]);
    const fixture = TestBed.createComponent(LeaderboardComponent);
    fixture.detectChanges();
    tick();
    params.next(convertToParamMap({ gameSlug: 'unknown' }));
    tick();
    fixture.detectChanges();
    expect(records.leaderboard).toHaveBeenCalledTimes(1);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Game not found');
    params.next(convertToParamMap({ gameSlug: 'sea-salt-paper' }));
    tick();
    fixture.detectChanges();
    expect(records.leaderboard).toHaveBeenCalledWith('sea-salt-paper');
    expect((fixture.nativeElement as HTMLElement).querySelector('h1')?.textContent).toContain('Sea Salt & Paper');
    params.next(convertToParamMap({ gameSlug: 'dominion' }));
    tick();
    fixture.detectChanges();
    expect(records.leaderboard).toHaveBeenCalledWith('dominion');
    expect((fixture.nativeElement as HTMLElement).querySelector('h1')?.textContent).toContain('Dominion');
    fixture.destroy();
  }));

  it('never displays the previous user’s scores after an account switch', fakeAsync(() => {
    let finishFirst!: (entries: LeaderboardEntry[]) => void;
    records.leaderboard.and.returnValues(
      new Promise((resolve) => { finishFirst = resolve; }),
      Promise.resolve([entry('new', 'New user', 7)]),
    );
    const fixture = TestBed.createComponent(LeaderboardComponent);
    fixture.detectChanges();
    tick();
    user.set({ uid: 'user-2' });
    fixture.detectChanges();
    tick();
    finishFirst([entry('old', 'Previous user', 99)]);
    tick();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('New user');
    expect(text).not.toContain('Previous user');
    user.set(null);
    fixture.detectChanges();
    tick();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('New user');
    fixture.destroy();
  }));
});
