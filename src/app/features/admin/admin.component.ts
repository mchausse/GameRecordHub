import { Component, OnInit, signal } from '@angular/core';
import { getFunctions, httpsCallable } from 'firebase/functions';

import { firebaseApp } from '../../core/firebase/firebase';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

export interface AnalyticsReport {
  funnel: { site_visit: number; game_started: number; game_saved: number };
  totalSaved: number;
  byGame: { game: string; count: number }[];
  daily: { date: string; game: string; count: number }[];
  languages: { language: string; users: number }[];
}

export const adminApi = {
  load: async (): Promise<AnalyticsReport> => {
    const call = httpsCallable<void, AnalyticsReport>(getFunctions(firebaseApp, 'us-central1'), 'analyticsReport');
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
  readonly report = signal<AnalyticsReport | null>(null);
  readonly error = signal(false);
  readonly loading = signal(true);

  async ngOnInit(): Promise<void> {
    try {
      this.report.set(await adminApi.load());
    } catch (error) {
      console.error('Unable to load admin analytics.', error);
      this.error.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  width(value: number, max: number): number {
    return max ? value / max * 100 : 0;
  }

  gameMax(report: AnalyticsReport): number {
    return Math.max(0, ...report.byGame.map((row) => row.count));
  }

  dailyMax(report: AnalyticsReport): number {
    return Math.max(0, ...this.dailyTotals(report).map((row) => row.count));
  }

  funnelMax(report: AnalyticsReport): number {
    return Math.max(...Object.values(report.funnel), 0);
  }

  languageMax(report: AnalyticsReport): number {
    return Math.max(0, ...report.languages.map((row) => row.users));
  }

  dailyTotals(report: AnalyticsReport): { date: string; count: number }[] {
    const totals = new Map<string, number>();
    for (const row of report.daily) totals.set(row.date, (totals.get(row.date) ?? 0) + row.count);
    return Array.from(totals, ([date, count]) => ({ date, count }));
  }
}
