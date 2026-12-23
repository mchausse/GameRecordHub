import { Component, computed, DestroyRef, inject, OnInit, signal, ChangeDetectionStrategy, WritableSignal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { catchError, EMPTY, exhaustMap, from, tap, timer } from 'rxjs';

import { firebaseApp } from '../../core/firebase/firebase';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { GameIconComponent } from '../../shared/game-icon.component';
import { gameName, GAME_SLUGS } from '../../shared/games';
import { DailySeries, DailyTrendComponent, DailyValue } from './daily-trend.component';

type Metric = 'visitors' | 'openings' | 'saved';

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

function percent(value: number, max: number): number {
  return max ? value / max * 100 : 0;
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
  imports: [DailyTrendComponent, GameIconComponent, TranslatePipe],
  templateUrl: './admin.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './admin.component.scss',
})
export class AdminComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly i18n = inject(I18nService);
  readonly gameName = gameName;
  readonly report = signal<AnalyticsReport | null>(null);
  readonly error = signal(false);
  readonly savedGames = signal<SavedGamesReport | null>(null);
  readonly savedGamesError = signal(false);
  readonly dailyAnalytics = signal<DailyAnalyticsReport | null>(null);
  readonly dailyAnalyticsError = signal(false);
  readonly refreshing = signal(false);
  readonly activeUsers = signal<number | null>(null);
  readonly realtimeLoading = signal(true);
  readonly realtimeError = signal(false);
  readonly metric = signal<Metric>('visitors');
  readonly metrics: ReadonlyArray<{ id: Metric; label: string }> = [
    { id: 'visitors', label: 'Visitors' },
    { id: 'openings', label: 'Sheets opened' },
    { id: 'saved', label: 'Games saved' },
  ];

  /** The first series is always the total; the others split it by language or game. */
  readonly trend = computed<{ endDate: string; series: DailySeries[] } | null>(() => {
    if (this.metric() === 'saved') {
      const report = this.savedGames();
      return report && {
        endDate: report.endDate,
        series: [
          { label: this.i18n.translate('All games'), values: report.daily },
          ...groupSeries(report.dailyByGame, (row) => gameName(row.game)),
        ],
      };
    }
    const report = this.dailyAnalytics();
    if (!report) return null;
    return {
      endDate: report.endDate,
      series: this.metric() === 'visitors'
        ? [
          { label: this.i18n.translate('All visitors'), values: report.visitors },
          ...groupSeries(report.languages, (row) => this.languageName(row.language)),
        ]
        : [
          { label: this.i18n.translate('All games'), values: sumDaily(report.openings) },
          ...groupSeries(report.openings, (row) => gameName(row.game)),
        ],
    };
  });
  readonly trendError = computed(() => this.metric() === 'saved' ? this.savedGamesError() : this.dailyAnalyticsError());

  readonly funnel = computed(() => {
    const funnel = this.report()?.funnel;
    if (!funnel) return [];
    const max = Math.max(funnel.site_visit, funnel.game_started, funnel.game_saved);
    return [
      { label: 'Visited', count: funnel.site_visit },
      { label: 'Opened a score sheet', count: funnel.game_started },
      { label: 'Saved a game', count: funnel.game_saved },
    ].map((step) => ({
      ...step, width: percent(step.count, max),
      share: funnel.site_visit ? Math.round(percent(step.count, funnel.site_visit)) : null,
    }));
  });

  /** One row per game. A count is null while its report is missing, which is not the same as zero. */
  readonly games = computed(() => {
    const saved = this.savedGames()?.byGame;
    const openings = this.report()?.openings;
    const slugs = new Set([...saved ?? [], ...openings ?? []].map(({ game }) => game));
    const max = Math.max(0, ...(saved ?? []).map(({ count }) => count));
    return Array.from(slugs, (slug) => {
      const savedCount = saved ? saved.find(({ game }) => game === slug)?.count ?? 0 : null;
      return {
        slug, saved: savedCount, width: percent(savedCount ?? 0, max),
        opened: openings ? openings.find(({ game }) => game === slug)?.count ?? 0 : null,
      };
    }).sort((a, b) => (b.saved ?? 0) - (a.saved ?? 0) || (b.opened ?? 0) - (a.opened ?? 0)
      || gameName(a.slug).localeCompare(gameName(b.slug)));
  });
  readonly idleGames = computed(() => {
    if (!this.savedGames() || !this.report()) return '';
    const active = new Set(this.games().map(({ slug }) => slug));
    return GAME_SLUGS.filter((slug) => !active.has(slug)).map(gameName).join(', ');
  });

  readonly languages = computed(() => {
    const rows = this.report()?.languages ?? [];
    const max = Math.max(0, ...rows.map(({ users }) => users));
    return rows.map(({ language, users }) => ({
      language, users, name: this.languageName(language), width: percent(users, max),
    })).sort((a, b) => b.users - a.users);
  });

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
    void this.refresh();
  }

  async refresh(): Promise<void> {
    if (this.refreshing()) return;
    this.refreshing.set(true);
    await Promise.all([
      this.load(adminApi.load, this.report, this.error, 'Unable to load admin analytics.'),
      this.load(adminApi.loadSavedGames, this.savedGames, this.savedGamesError, 'Unable to load saved games report.'),
      this.load(adminApi.loadDailyAnalytics, this.dailyAnalytics, this.dailyAnalyticsError, 'Unable to load daily analytics.'),
    ]);
    this.refreshing.set(false);
  }

  /** Each report loads on its own, so one failure leaves the others on screen. */
  private async load<T>(
    request: () => Promise<T>, data: WritableSignal<T | null>, failed: WritableSignal<boolean>, message: string,
  ): Promise<void> {
    try {
      data.set(await request());
      failed.set(false);
    } catch (error) {
      console.error(message, error);
      data.set(null);
      failed.set(true);
    }
  }

  private languageName(code: string): string {
    try {
      return new Intl.DisplayNames(this.i18n.locale(), { type: 'language', languageDisplay: 'standard' }).of(code) ?? code;
    } catch {
      // Analytics also reports placeholders such as "(not set)", which are not language codes.
      return code;
    }
  }
}
