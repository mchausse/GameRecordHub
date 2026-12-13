import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { catchError, EMPTY, exhaustMap, from, tap, timer } from 'rxjs';

import { firebaseApp } from '../../core/firebase/firebase';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

export interface AnalyticsReport {
  funnel: { site_visit: number; game_started: number; game_saved: number };
  languages: { language: string; users: number }[];
  openings: { game: string; count: number }[];
}

export interface SavedGamesReport {
  totalSaved: number;
  byGame: { game: string; count: number }[];
  daily: { date: string; count: number }[];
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
};

@Component({
  selector: 'app-admin',
  imports: [TranslatePipe],
  templateUrl: './admin.component.html',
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

  dailyMax(report: SavedGamesReport): number {
    return Math.max(0, ...report.daily.map((row) => row.count));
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
