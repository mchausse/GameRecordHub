import { Injectable, effect, inject, isDevMode } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { Analytics, getAnalytics, isSupported, logEvent } from 'firebase/analytics';
import { filter } from 'rxjs';

import { environment } from '../../../environments/environment';
import { firebaseApp } from '../firebase/firebase';
import { I18nService } from '../i18n/i18n.service';

export type GameSlug = 'castle-combo' | 'concordia' | 'lost-cities' | 'sea-salt-paper';

export const analyticsApi = {
  enabled: () => !isDevMode() && 'measurementId' in environment.firebase
    && !['localhost', '127.0.0.1', '::1'].includes(location.hostname),
  isSupported,
  getAnalytics,
  logEvent,
};

@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  private readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  private readonly analytics: Promise<Analytics | null> = this.initialize();

  constructor() {
    this.send('site_visit');
    effect(() => this.send('language_used', { app_language: this.i18n.locale() }));
    this.router.events.pipe(filter((event) => event instanceof NavigationEnd)).subscribe((event) => {
      const path = (event as NavigationEnd).urlAfterRedirects.split(/[?#]/)[0];
      const slug = path.startsWith('/games/') ? path.slice('/games/'.length) : '';
      if (this.isGameSlug(slug)) this.send('game_started', { game_slug: slug });
    });
  }

  saved(game: GameSlug): void {
    this.send('game_saved', { game_slug: game });
  }

  private isGameSlug(value: string): value is GameSlug {
    return ['castle-combo', 'concordia', 'lost-cities', 'sea-salt-paper'].includes(value);
  }

  private async initialize(): Promise<Analytics | null> {
    if (!analyticsApi.enabled()) {
      return null;
    }
    try {
      if (!await analyticsApi.isSupported()) {
        console.warn('Analytics is not supported in this browser.');
        return null;
      }
      return analyticsApi.getAnalytics(firebaseApp);
    } catch (error) {
      console.error('Unable to initialize analytics.', error);
      return null;
    }
  }

  private send(event: string, params?: Record<string, string>): void {
    void this.analytics.then((analytics) => {
      if (analytics) analyticsApi.logEvent(analytics, event, params);
    }).catch((error: unknown) => console.error('Unable to record analytics event.', error));
  }
}
