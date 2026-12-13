import { TestBed } from '@angular/core/testing';
import { AdminComponent, adminApi } from './admin.component';

describe('AdminComponent', () => {
  it('displays totals and daily sums from the report', async () => {
    spyOn(adminApi, 'load').and.resolveTo({
      funnel: { site_visit: 12, game_started: 8, game_saved: 3 },
      totalSaved: 5,
      byGame: [{ game: 'concordia', count: 3 }],
      daily: [
        { date: '2026-01-01', game: 'concordia', count: 2 },
        { date: '2026-01-01', game: 'castle-combo', count: 1 },
      ],
      languages: [{ language: 'fr-CA', users: 4 }],
    });
    const fixture = TestBed.createComponent(AdminComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('concordia');
    expect(text).toContain('2026-01-01');
    expect(text).toContain('fr-CA');
    expect(fixture.componentInstance.dailyTotals(fixture.componentInstance.report()!))
      .toEqual([{ date: '2026-01-01', count: 3 }]);
  });

  it('shows an error instead of empty metrics when the report fails', async () => {
    spyOn(adminApi, 'load').and.rejectWith(new Error('not configured'));
    spyOn(console, 'error');
    const fixture = TestBed.createComponent(AdminComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')).not.toBeNull();
    expect(fixture.componentInstance.report()).toBeNull();
  });
});
