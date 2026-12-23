import { Component, computed, DestroyRef, inject, OnInit, signal, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { catchError, EMPTY, exhaustMap, from, tap, timer } from 'rxjs';

import { firebaseApp } from '../../core/firebase/firebase';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { DailySeries, DailyTrendComponent, DailyValue } from './daily-trend.component';

export interface AnalyticsReport {
  funnel: { site_visit: number; game_started: number; game_saved: number };
  languages: { language: string; users: number }[];
  openings: { game: string; count: number }[];
}

export interface SavedGamesReport {
  totalSaved: number;
  endDate: string;
  byGame: { game: string; count: number }[];
  daily: { date: string; count: number }[];
  dailyByGame: { date: string; game: string; count: number }[];
}

export interface DailyAnalyticsReport {
  endDate: string;
  timeZone: string;
  visitors: DailyValue[];
  openings: { date: string; game: string; count: number }[];
  languages: { date: string; language: string; count: number }[];
}

function groupSeries<T extends DailyValue>(rows: T[], label: (row: T) => string): DailySeries[] {
  const groups = new Map<string, DailyValue[]>();
  for (const row of rows) {
    const key = label(row);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push({ date: row.date, count: row.count });
  }
  return Array.from(groups, ([name, values]) => ({ label: name, values }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

function sumDaily(rows: DailyValue[]): DailyValue[] {
  const totals = new Map<string, number>();
  for (const { date, count } of rows) totals.set(date, (totals.get(date) ?? 0) + count);
  return Array.from(totals, ([date, count]) => ({ date, count }));
}

export const adminApi = {
  load: async (): Promise<AnalyticsReport> => {
    const call = httpsCallable<void, AnalyticsReport>(getFunctions(firebaseApp, 'us-central1'), 'analyticsReport');
    return (await call()).data;
  },
  loadRealtime: async (): Promise<{ activeUsers: number }> => {
    const call = httpsCallable<void, { activeUsers: number }>(getFunctions(firebaseApp, 'us-central1'), 'analyticsRealtime');
    return (await call()).data;
  },
  loadSavedGames: async (): Promise<SavedGamesReport> => {
    const call = httpsCallable<void, SavedGamesReport>(getFunctions(firebaseApp, 'us-central1'), 'savedGamesReport');
    return (await call()).data;
  },
  loadDailyAnalytics: async (): Promise<DailyAnalyticsReport> => {
    const call = httpsCallable<void, DailyAnalyticsReport>(getFunctions(firebaseApp, 'us-central1'), 'analyticsDaily');
    return (await call()).data;
  },
};

@Component({
  selector: 'app-admin',
  imports: [TranslatePipe, DailyTrendComponent],
  templateUrl: './admin.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './admin.component.scss',
})
export class AdminComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  readonly report = signal<AnalyticsReport | null>(null);
  readonly error = signal(false);
  readonly loading = signal(true);
  readonly savedGames = signal<SavedGamesReport | null>(null);
  readonly savedGamesError = signal(false);
  readonly savedGamesLoading = signal(false);
  readonly savedDaily = computed<DailySeries[]>(() => {
    const report = this.savedGames();
    return report ? [{ label: 'Games saved', values: report.daily }] : [];
  });
  readonly savedByGame = computed(() => {
    const report = this.savedGames();
    return report ? groupSeries(report.dailyByGame, (row) => row.game) : [];
  });
  readonly dailyAnalytics = signal<DailyAnalyticsReport | null>(null);
  readonly dailyAnalyticsLoading = signal(true);
  readonly dailyAnalyticsError = signal(false);
  readonly dailyVisitors = computed<DailySeries[]>(() => {
    const report = this.dailyAnalytics();
    return report ? [{ label: 'Visitors', values: report.visitors }] : [];
  });
  readonly dailyOpenings = computed<DailySeries[]>(() => {
    const report = this.dailyAnalytics();
    if (!report) return [];
    const openings = report.openings;
    return [
      { label: 'All games', values: sumDaily(openings) },
      ...groupSeries(openings, (row) => row.game),
    ];
  });
  readonly dailyLanguages = computed(() => {
    const report = this.dailyAnalytics();
    return report ? groupSeries(report.languages, (row) => row.language) : [];
  });
  readonly activeUsers = signal<number | null>(null);
  readonly realtimeLoading = signal(true);
  readonly realtimeError = signal(false);

  ngOnInit(): void {
    timer(0, 60_000).pipe(
      exhaustMap(() => from(adminApi.loadRealtime()).pipe(
        tap(({ activeUsers }) => {
          this.activeUsers.set(activeUsers);
          this.realtimeLoading.set(false);
          this.realtimeError.set(false);
        }),
        catchError((error: unknown) => {
          console.error('Unable to load realtime analytics.', error);
          this.activeUsers.set(null);
          this.realtimeLoading.set(false);
          this.realtimeError.set(true);
          return EMPTY;
        }),
      )),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe();
    void this.loadAnalytics();
    void this.loadSavedGames();
    void this.loadDailyAnalytics();
  }

  private async loadDailyAnalytics(): Promise<void> {
    try {
      this.dailyAnalytics.set(await adminApi.loadDailyAnalytics());
    } catch (error) {
      console.error('Unable to load daily analytics.', error);
      this.dailyAnalyticsError.set(true);
    } finally {
      this.dailyAnalyticsLoading.set(false);
    }
  }

  private async loadAnalytics(): Promise<void> {
    try {
      this.report.set(await adminApi.load());
    } catch (error) {
      console.error('Unable to load admin analytics.', error);
      this.error.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  async loadSavedGames(): Promise<void> {
    if (this.savedGamesLoading()) return;
    this.savedGamesLoading.set(true);
    this.savedGamesError.set(false);
    try {
      this.savedGames.set(await adminApi.loadSavedGames());
    } catch (error) {
      console.error('Unable to load saved games report.', error);
      this.savedGamesError.set(true);
    } finally {
      this.savedGamesLoading.set(false);
    }
  }

  width(value: number, max: number): number {
    return max ? value / max * 100 : 0;
  }

  gameMax(report: SavedGamesReport): number {
    return Math.max(0, ...report.byGame.map((row) => row.count));
  }

  funnelMax(report: AnalyticsReport): number {
    return Math.max(...Object.values(report.funnel), 0);
  }

  languageMax(report: AnalyticsReport): number {
    return Math.max(0, ...report.languages.map((row) => row.users));
  }

  openingMax(report: AnalyticsReport): number {
    return Math.max(0, ...report.openings.map((row) => row.count));
  }
}
