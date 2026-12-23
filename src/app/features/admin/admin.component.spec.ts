import { ComponentFixture, fakeAsync, flushMicrotasks, TestBed, tick } from '@angular/core/testing';
import { AdminComponent, adminApi, DailyAnalyticsReport, SavedGamesReport } from './admin.component';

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
    expect(text).toContain('Concordia');
    expect(text).toContain('8 of 12 visitors opened a score sheet, and 3 saved a game');
    expect(text).toContain('French (Canada)');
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
    const widths = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.games .bar'))
      .map((bar) => bar.getBoundingClientRect().width);
    expect(widths[0]).toBeGreaterThan(0);
    expect(widths[1] / widths[0]).toBeCloseTo(6 / 8, 3);
    expect(widths[2] / widths[0]).toBeCloseTo(1 / 10, 3);
    fixture.destroy();
  }));

  /** Renders the page with these daily reports; everything else is empty. */
  function render(saved: Partial<SavedGamesReport>, daily: Partial<DailyAnalyticsReport> = {}): ComponentFixture<AdminComponent> {
    spyOn(adminApi, 'load').and.resolveTo({
      funnel: { site_visit: 0, game_started: 0, game_saved: 0 }, languages: [], openings: [],
    });
    spyOn(adminApi, 'loadRealtime').and.resolveTo({ activeUsers: 0 });
    (adminApi.loadSavedGames as jasmine.Spy).and.resolveTo({
      totalSaved: 0, endDate: '2026-12-13', byGame: [], daily: [], dailyByGame: [], ...saved,
    });
    (adminApi.loadDailyAnalytics as jasmine.Spy).and.resolveTo({
      endDate: '2026-12-13', timeZone: 'UTC', visitors: [], openings: [], languages: [], ...daily,
    });
    const fixture = TestBed.createComponent(AdminComponent);
    fixture.detectChanges();
    tick(0);
    fixture.detectChanges();
    return fixture;
  }

  function showMetric(fixture: ComponentFixture<AdminComponent>, index: number): void {
    (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.tabs button')[index].click();
    fixture.detectChanges();
  }

  it('keeps bars in proportion when counts have different widths', fakeAsync(() => {
    const fixture = render({ byGame: [{ game: 'azul', count: 12000 }, { game: 'wingspan', count: 6000 }, { game: 'dominion', count: 600 }] });
    fixture.componentInstance.report.set({
      funnel: { site_visit: 12000, game_started: 6000, game_saved: 600 }, openings: [],
      languages: [{ language: 'en', users: 12000 }, { language: 'fr', users: 6000 }, { language: 'de', users: 600 }],
    });
    const element = fixture.nativeElement as HTMLElement;
    document.body.append(element);
    element.style.cssText = 'display: block; width: 1100px';
    fixture.detectChanges();
    for (const section of ['.funnel', '.games', '.languages']) {
      const [first, second, third] = Array.from(element.querySelectorAll(`${section} .bar`), (bar) => bar.getBoundingClientRect().width);
      expect(second / first).withContext(section).toBeCloseTo(0.5, 2);
      expect(third / first).withContext(section).toBeCloseTo(0.05, 2);
    }
    fixture.destroy();
  }));

  it('plots 30 UTC days in proportion, including days with no saves', fakeAsync(() => {
    const fixture = render({ daily: [
      { date: '2026-11-14', count: 2 }, { date: '2026-11-29', count: 4 }, { date: '2026-12-13', count: 1 },
    ] });
    showMetric(fixture, 2);
    const element = fixture.nativeElement as HTMLElement;
    const heights = Array.from(element.querySelectorAll<HTMLElement>('.day .bar'), (bar) => bar.style.height);
    expect(heights).toHaveSize(30);
    expect([heights[0], heights[1], heights[15], heights[29]]).toEqual(['50%', '0%', '100%', '25%']);
    expect(Array.from(element.querySelectorAll('.tick'), (tick) => tick.textContent)).toEqual(['0', '1', '2', '3', '4']);
    expect(element.querySelector('.reading')?.textContent).toBe('Busiest day: Nov 29 (4)');
    const rows = element.querySelectorAll('.daily-totals li');
    expect(rows).toHaveSize(30);
    expect(rows[1].textContent).toContain('Nov 15');
    expect(rows[1].querySelector('strong')?.textContent).toBe('0');

    element.querySelectorAll('.day')[29].dispatchEvent(new MouseEvent('mouseenter'));
    fixture.detectChanges();
    expect(element.querySelector('.reading')?.textContent).toBe('Dec 13: 1');
    element.querySelector('.plot')!.dispatchEvent(new MouseEvent('mouseleave'));
    fixture.detectChanges();
    expect(element.querySelector('.reading')?.textContent).toContain('Busiest day');
    fixture.destroy();
  }));

  it('says there is no data instead of drawing an empty chart', fakeAsync(() => {
    const fixture = render({}, { visitors: [{ date: '2026-12-13', count: 0 }] });
    const element = fixture.nativeElement as HTMLElement;
    for (const metric of [0, 1, 2]) {
      showMetric(fixture, metric);
      expect(element.querySelector('.plot')).toBeNull();
      expect(element.querySelector('.activity')?.textContent).toContain('No data yet.');
    }
    fixture.destroy();
  }));

  it('switches metrics and splits them by language or game', fakeAsync(() => {
    const date = '2026-12-13';
    const fixture = render({
      daily: [{ date, count: 3 }],
      dailyByGame: [{ date, game: 'concordia', count: 1 }, { date, game: 'castle-combo', count: 2 }],
    }, {
      timeZone: 'America/Toronto', visitors: [{ date, count: 7 }],
      openings: [{ date, game: 'concordia', count: 3 }, { date, game: 'castle-combo', count: 2 }],
      languages: [{ date, language: 'en-CA', count: 4 }, { date, language: '(not set)', count: 2 }],
    });
    const element = fixture.nativeElement as HTMLElement;
    element.style.width = '320px';
    const lastDay = () => element.querySelector('.daily-totals li:last-child strong')?.textContent;
    const choose = (label: string) => {
      const select = element.querySelector<HTMLSelectElement>('app-daily-trend select')!;
      select.value = label;
      expect(select.value).toBe(label);
      select.dispatchEvent(new Event('change'));
      fixture.detectChanges();
    };
    expect(lastDay()).toBe('7');
    choose('English (Canada)');
    expect(lastDay()).toBe('4');
    choose('(not set)');
    expect(lastDay()).toBe('2');
    showMetric(fixture, 1);
    expect(lastDay()).toBe('5');
    choose('Concordia');
    expect(lastDay()).toBe('3');
    showMetric(fixture, 2);
    expect(lastDay()).toBe('1');
    choose('All games');
    expect(lastDay()).toBe('3');
    const trend = element.querySelector('app-daily-trend')!;
    expect(trend.scrollWidth).toBeLessThanOrEqual(trend.clientWidth);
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
    expect(element.querySelector('.funnel')?.textContent).toContain('1 of 2 visitors');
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
    expect(element.querySelector('tbody tr')?.textContent).toContain('Castle Combo');
    expect(element.querySelector('.saved b')?.textContent).toBe('–');
    expect(fixture.componentInstance.savedGames()).toBeNull();
    fixture.destroy();
  }));

  it('refreshes the reports without overlapping requests', fakeAsync(() => {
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
    void fixture.componentInstance.refresh();
    expect(saved).toHaveBeenCalledTimes(2);
    resolve({ totalSaved: 2, endDate: '2026-12-13', byGame: [], daily: [], dailyByGame: [] });
    flushMicrotasks();
    fixture.detectChanges();
    expect(element.querySelector('.total')?.textContent).toContain('2');
    fixture.destroy();
  }));
});
