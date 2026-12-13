import { fakeAsync, flushMicrotasks, TestBed, tick } from '@angular/core/testing';
import { AdminComponent, adminApi } from './admin.component';

describe('AdminComponent', () => {
  beforeEach(() => {
    spyOn(adminApi, 'loadSavedGames').and.resolveTo({ totalSaved: 0, byGame: [], daily: [] });
  });

  it('displays totals and daily sums from the report', fakeAsync(() => {
    spyOn(adminApi, 'load').and.resolveTo({
      funnel: { site_visit: 12, game_started: 8, game_saved: 3 },
      languages: [{ language: 'fr-CA', users: 4 }],
      openings: [{ game: 'concordia', count: 8 }],
    });
    (adminApi.loadSavedGames as jasmine.Spy).and.resolveTo({
      totalSaved: 5,
      byGame: [{ game: 'concordia', count: 3 }],
      daily: [{ date: '2026-01-01', count: 3 }],
    });
    spyOn(adminApi, 'loadRealtime').and.resolveTo({ activeUsers: 0 });
    const fixture = TestBed.createComponent(AdminComponent);
    fixture.detectChanges();
    tick(0);
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('concordia');
    expect(text).toContain('2026-01-01');
    expect(text).toContain('fr-CA');
    expect(fixture.componentInstance.savedGames()?.totalSaved).toBe(5);
    expect(fixture.componentInstance.report()?.openings[0].count).toBe(8);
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
    (adminApi.loadSavedGames as jasmine.Spy).and.resolveTo({ totalSaved: 5, byGame: [], daily: [] });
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
    let resolve!: (value: { totalSaved: number; byGame: []; daily: [] }) => void;
    const saved = adminApi.loadSavedGames as jasmine.Spy;
    saved.and.returnValues(
      Promise.resolve({ totalSaved: 1, byGame: [], daily: [] }),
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
    resolve({ totalSaved: 2, byGame: [], daily: [] });
    flushMicrotasks();
    fixture.detectChanges();
    expect(element.querySelector('.total')?.textContent).toContain('2');
    fixture.destroy();
  }));
});
