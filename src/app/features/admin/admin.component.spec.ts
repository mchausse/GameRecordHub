import { fakeAsync, flushMicrotasks, TestBed, tick } from '@angular/core/testing';
import { AdminComponent, adminApi } from './admin.component';

describe('AdminComponent', () => {
  beforeEach(() => {
    spyOn(adminApi, 'loadSavedGames').and.resolveTo({
      totalSaved: 0, endDate: '2026-12-13', byGame: [], daily: [], dailyByGame: [],
    });
    spyOn(adminApi, 'loadDailyAnalytics').and.resolveTo({
      endDate: '2026-12-13', timeZone: 'UTC', visitors: [], openings: [], languages: [],
    });
  });

  it('displays totals and daily sums from the report', fakeAsync(() => {
    const today = new Date().toISOString().slice(0, 10);
    spyOn(adminApi, 'load').and.resolveTo({
      funnel: { site_visit: 12, game_started: 8, game_saved: 3 },
      languages: [{ language: 'fr-CA', users: 4 }],
      openings: [{ game: 'concordia', count: 8 }],
    });
    (adminApi.loadSavedGames as jasmine.Spy).and.resolveTo({
      totalSaved: 5,
      endDate: today,
      byGame: [{ game: 'concordia', count: 3 }],
      daily: [{ date: today, count: 3 }],
      dailyByGame: [],
    });
    spyOn(adminApi, 'loadRealtime').and.resolveTo({ activeUsers: 0 });
    const fixture = TestBed.createComponent(AdminComponent);
    fixture.detectChanges();
    tick(0);
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('concordia');
    expect(text).toContain(today);
    expect(text).toContain('fr-CA');
    expect(fixture.componentInstance.savedGames()?.totalSaved).toBe(5);
    expect(fixture.componentInstance.report()?.openings[0].count).toBe(8);
    fixture.destroy();
  }));

  it('draws bars in proportion to their counts, whatever the width of the count', fakeAsync(() => {
    spyOn(adminApi, 'load').and.resolveTo({
      funnel: { site_visit: 0, game_started: 0, game_saved: 0 }, languages: [], openings: [],
    });
    spyOn(adminApi, 'loadRealtime').and.resolveTo({ activeUsers: 0 });
    (adminApi.loadSavedGames as jasmine.Spy).and.resolveTo({
      totalSaved: 148000, endDate: '2026-12-13', daily: [], dailyByGame: [],
      byGame: [{ game: 'castle-combo', count: 80000 }, { game: 'sea-salt-paper', count: 60000 }, { game: 'dominion', count: 8000 }],
    });
    const fixture = TestBed.createComponent(AdminComponent);
    fixture.detectChanges();
    tick(0);
    fixture.detectChanges();
    const widths = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.bar'))
      .slice(0, 3).map((bar) => bar.getBoundingClientRect().width);
    expect(widths[0]).toBeGreaterThan(0);
    expect(widths[1] / widths[0]).toBeCloseTo(6 / 8, 3);
    expect(widths[2] / widths[0]).toBeCloseTo(1 / 10, 3);
    fixture.destroy();
  }));

  it('plots 30 UTC days on a horizontal timeline, including days with no saves', fakeAsync(() => {
    spyOn(adminApi, 'load').and.resolveTo({
      funnel: { site_visit: 0, game_started: 0, game_saved: 0 }, languages: [], openings: [],
    });
    spyOn(adminApi, 'loadRealtime').and.resolveTo({ activeUsers: 0 });
    const now = new Date();
    const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    const date = (daysAgo: number) => new Date(today - daysAgo * 86_400_000).toISOString().slice(0, 10);
    (adminApi.loadSavedGames as jasmine.Spy).and.resolveTo({
      totalSaved: 7, endDate: date(0), byGame: [], dailyByGame: [], daily: [
        { date: date(29), count: 2 },
        { date: date(14), count: 4 },
        { date: date(0), count: 1 },
      ],
    });
    const fixture = TestBed.createComponent(AdminComponent);
    fixture.detectChanges();
    tick(0);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const points = element.querySelector('polyline')!.getAttribute('points')!.split(' ').map(
      (point) => point.split(',').map(Number),
    );
    expect(points.length).toBe(30);
    expect(points[0]).toEqual([4, 58]);
    expect(points[1][1]).toBe(110);
    expect(points[15][1]).toBe(6);
    expect(points[29]).toEqual([296, 84]);
    expect(element.querySelectorAll('.line-chart-point').length).toBe(3);
    const rows = element.querySelectorAll('.daily-totals li');
    expect(rows.length).toBe(30);
    expect(rows[1].textContent).toContain(date(28));
    expect(rows[1].querySelector('strong')?.textContent).toBe('0');
    fixture.destroy();
  }));

  it('handles one recorded day and an empty daily report', fakeAsync(() => {
    spyOn(adminApi, 'load').and.resolveTo({
      funnel: { site_visit: 0, game_started: 0, game_saved: 0 }, languages: [], openings: [],
    });
    spyOn(adminApi, 'loadRealtime').and.resolveTo({ activeUsers: 0 });
    const today = new Date().toISOString().slice(0, 10);
    (adminApi.loadSavedGames as jasmine.Spy).and.resolveTo({
      totalSaved: 1, endDate: today, byGame: [], dailyByGame: [], daily: [{ date: today, count: 1 }],
    });
    const fixture = TestBed.createComponent(AdminComponent);
    fixture.detectChanges();
    tick(0);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelectorAll('.line-chart-point').length).toBe(1);
    expect(element.querySelector('.line-chart-point')?.getAttribute('cy')).toBe('6');
    fixture.componentInstance.savedGames.set({ totalSaved: 0, endDate: today, byGame: [], daily: [], dailyByGame: [] });
    fixture.detectChanges();
    expect(element.querySelector('.line-chart')).toBeNull();
    expect(element.querySelector('details')).toBeNull();
    fixture.destroy();
  }));

  it('shows daily trends and switches between game and language series', fakeAsync(() => {
    spyOn(adminApi, 'load').and.resolveTo({
      funnel: { site_visit: 0, game_started: 0, game_saved: 0 }, languages: [], openings: [],
    });
    spyOn(adminApi, 'loadRealtime').and.resolveTo({ activeUsers: 0 });
    (adminApi.loadSavedGames as jasmine.Spy).and.resolveTo({
      totalSaved: 3, endDate: '2026-01-01', byGame: [], daily: [{ date: '2026-01-01', count: 3 }],
      dailyByGame: [
        { date: '2026-01-01', game: 'concordia', count: 1 },
        { date: '2026-01-01', game: 'castle-combo', count: 2 },
      ],
    });
    (adminApi.loadDailyAnalytics as jasmine.Spy).and.resolveTo({
      endDate: '2025-12-31', timeZone: 'America/Toronto',
      visitors: [{ date: '2025-12-31', count: 7 }],
      openings: [
        { date: '2025-12-31', game: 'concordia', count: 3 },
        { date: '2025-12-31', game: 'castle-combo', count: 2 },
      ],
      languages: [
        { date: '2025-12-31', language: 'en-CA', count: 4 },
        { date: '2025-12-31', language: 'fr-CA', count: 2 },
      ],
    });
    const fixture = TestBed.createComponent(AdminComponent);
    (fixture.nativeElement as HTMLElement).style.width = '320px';
    fixture.detectChanges();
    tick(0);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const trends = element.querySelectorAll('app-daily-trend');
    expect(trends.length).toBe(5);
    for (const trend of Array.from(trends)) {
      expect(trend.scrollWidth).toBeLessThanOrEqual(trend.clientWidth);
    }
    expect(trends[2].querySelector('.line-chart-dates')?.textContent).toContain('2025-12-31');
    expect(trends[2].querySelector('.daily-totals li:last-child strong')?.textContent).toBe('7');
    expect(trends[3].querySelector('.daily-totals li:last-child strong')?.textContent).toBe('5');
    const choose = (index: number, value: string) => {
      const select = trends[index].querySelector('select')!;
      select.value = value;
      select.dispatchEvent(new Event('change'));
      fixture.detectChanges();
    };
    choose(1, 'concordia');
    expect(trends[1].querySelector('.daily-totals li:last-child strong')?.textContent).toBe('1');
    choose(3, 'concordia');
    expect(trends[3].querySelector('.daily-totals li:last-child strong')?.textContent).toBe('3');
    choose(4, 'fr-CA');
    expect(trends[4].querySelector('.daily-totals li:last-child strong')?.textContent).toBe('2');
    expect(element.textContent).toContain('America/Toronto');
    fixture.destroy();
  }));

  it('keeps saved games and existing analytics visible when daily analytics fail', fakeAsync(() => {
    spyOn(adminApi, 'load').and.resolveTo({
      funnel: { site_visit: 2, game_started: 1, game_saved: 0 }, languages: [], openings: [],
    });
    spyOn(adminApi, 'loadRealtime').and.resolveTo({ activeUsers: 1 });
    (adminApi.loadDailyAnalytics as jasmine.Spy).and.rejectWith(new Error('unavailable'));
    spyOn(console, 'error');
    const fixture = TestBed.createComponent(AdminComponent);
    fixture.detectChanges();
    tick(0);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('[role="alert"]')?.textContent).toContain('Daily analytics');
    expect(element.querySelector('.total')?.textContent).toContain('0');
    expect(element.textContent).toContain('Visitors and activity');
    fixture.destroy();
  }));

  it('shows an error instead of empty metrics when the report fails', fakeAsync(() => {
    spyOn(adminApi, 'load').and.rejectWith(new Error('not configured'));
    spyOn(adminApi, 'loadRealtime').and.resolveTo({ activeUsers: 0 });
    spyOn(console, 'error');
    const fixture = TestBed.createComponent(AdminComponent);
    fixture.detectChanges();
    tick(0);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')).not.toBeNull();
    expect(fixture.componentInstance.report()).toBeNull();
    fixture.destroy();
  }));

  it('displays zero and refreshes the active visitor count each minute', fakeAsync(() => {
    spyOn(adminApi, 'load').and.resolveTo({
      funnel: { site_visit: 0, game_started: 0, game_saved: 0 },
      languages: [], openings: [],
    });
    const realtime = spyOn(adminApi, 'loadRealtime');
    realtime.and.returnValues(Promise.resolve({ activeUsers: 0 }), Promise.resolve({ activeUsers: 3 }));
    const fixture = TestBed.createComponent(AdminComponent);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('.realtime [role="status"]')).not.toBeNull();
    tick(0);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('.realtime-count')?.textContent?.trim()).toBe('0');
    tick(59_999);
    expect(realtime).toHaveBeenCalledTimes(1);
    tick(1);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('.realtime-count')?.textContent?.trim()).toBe('3');
    fixture.destroy();
    tick(120_000);
    expect(realtime).toHaveBeenCalledTimes(2);
  }));

  it('shows realtime errors independently and recovers on refresh', fakeAsync(() => {
    spyOn(adminApi, 'load').and.resolveTo({
      funnel: { site_visit: 0, game_started: 0, game_saved: 0 },
      languages: [], openings: [],
    });
    (adminApi.loadSavedGames as jasmine.Spy).and.resolveTo({
      totalSaved: 5, endDate: '2026-12-13', byGame: [], daily: [], dailyByGame: [],
    });
    const realtime = spyOn(adminApi, 'loadRealtime');
    let calls = 0;
    realtime.and.callFake(async () => {
      calls++;
      if (calls === 2) throw new Error('unavailable');
      return { activeUsers: calls === 1 ? 1 : 2 };
    });
    spyOn(console, 'error');
    const fixture = TestBed.createComponent(AdminComponent);
    fixture.detectChanges();
    tick(0);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.realtime-count')?.textContent?.trim()).toBe('1');
    tick(60_000);
    fixture.detectChanges();
    expect(element.querySelector('.realtime [role="alert"]')).not.toBeNull();
    expect(element.querySelector('.total')?.textContent).toContain('5');
    expect(element.querySelector('.realtime-count')).toBeNull();
    tick(60_000);
    fixture.detectChanges();
    expect(element.querySelector('.realtime [role="alert"]')).toBeNull();
    expect(element.querySelector('.realtime-count')?.textContent?.trim()).toBe('2');
    fixture.destroy();
  }));

  it('does not overlap pending realtime requests or update after destruction', fakeAsync(() => {
    spyOn(adminApi, 'load').and.resolveTo({
      funnel: { site_visit: 0, game_started: 0, game_saved: 0 },
      languages: [], openings: [],
    });
    let resolve!: (value: { activeUsers: number }) => void;
    const realtime = spyOn(adminApi, 'loadRealtime').and.returnValue(
      new Promise((done) => { resolve = done; }),
    );
    const fixture = TestBed.createComponent(AdminComponent);
    fixture.detectChanges();
    tick(120_000);
    expect(realtime).toHaveBeenCalledTimes(1);
    fixture.destroy();
    resolve({ activeUsers: 9 });
    flushMicrotasks();
    tick(60_000);
    expect(fixture.componentInstance.activeUsers()).toBeNull();
    expect(realtime).toHaveBeenCalledTimes(1);
  }));

  it('keeps analytics visible when saved-game statistics fail', fakeAsync(() => {
    spyOn(adminApi, 'load').and.resolveTo({
      funnel: { site_visit: 2, game_started: 1, game_saved: 0 },
      languages: [], openings: [{ game: 'castle-combo', count: 4 }],
    });
    spyOn(adminApi, 'loadRealtime').and.resolveTo({ activeUsers: 1 });
    (adminApi.loadSavedGames as jasmine.Spy).and.rejectWith(new Error('database unavailable'));
    spyOn(console, 'error');
    const fixture = TestBed.createComponent(AdminComponent);
    fixture.detectChanges();
    tick(0);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('[role="alert"]')?.textContent).toContain('Saved game statistics');
    expect(element.textContent).toContain('castle-combo');
    expect(fixture.componentInstance.savedGames()).toBeNull();
    fixture.destroy();
  }));

  it('refreshes saved-game counts without overlapping requests', fakeAsync(() => {
    spyOn(adminApi, 'load').and.resolveTo({
      funnel: { site_visit: 0, game_started: 0, game_saved: 0 }, languages: [], openings: [],
    });
    spyOn(adminApi, 'loadRealtime').and.resolveTo({ activeUsers: 0 });
    let resolve!: (value: { totalSaved: number; endDate: string; byGame: []; daily: []; dailyByGame: [] }) => void;
    const saved = adminApi.loadSavedGames as jasmine.Spy;
    saved.and.returnValues(
      Promise.resolve({ totalSaved: 1, endDate: '2026-12-13', byGame: [], daily: [], dailyByGame: [] }),
      new Promise((done) => { resolve = done; }),
    );
    const fixture = TestBed.createComponent(AdminComponent);
    fixture.detectChanges();
    tick(0);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.total')?.textContent).toContain('1');
    element.querySelector('button')!.click();
    void fixture.componentInstance.loadSavedGames();
    expect(saved).toHaveBeenCalledTimes(2);
    resolve({ totalSaved: 2, endDate: '2026-12-13', byGame: [], daily: [], dailyByGame: [] });
    flushMicrotasks();
    fixture.detectChanges();
    expect(element.querySelector('.total')?.textContent).toContain('2');
    fixture.destroy();
  }));
});
