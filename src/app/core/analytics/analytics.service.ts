import { Injectable, effect, inject, isDevMode } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import type { Analytics } from 'firebase/analytics';
import { filter } from 'rxjs';

import { environment } from '../../../environments/environment';
import { firebaseApp } from '../firebase/firebase';
import { I18nService } from '../i18n/i18n.service';

export type GameSlug = 'azul' | 'castle-combo' | 'castles-of-burgundy' | 'clank-catacombs' | 'concordia' | 'dominion' | 'harmonies' | 'lost-cities' | 'sea-salt-paper' | 'wingspan';
type AnalyticsSdk = Pick<typeof import('firebase/analytics'), 'isSupported' | 'getAnalytics' | 'logEvent'>;
type AnalyticsClient = { instance: Analytics; logEvent: AnalyticsSdk['logEvent'] };

export function shouldEnableAnalytics(qa: boolean, development: boolean, hasMeasurementId: boolean, hostname: string): boolean {
  return !qa && !development && hasMeasurementId && !['localhost', '127.0.0.1', '::1'].includes(hostname);
}

export const analyticsApi = {
  enabled: () => shouldEnableAnalytics(environment.qa, isDevMode(), 'measurementId' in environment.firebase, location.hostname),
  load: (): Promise<AnalyticsSdk> => import('firebase/analytics'),
};

@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  private readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  private readonly analytics: Promise<AnalyticsClient | null> = this.initialize();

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
    return ['azul', 'castle-combo', 'castles-of-burgundy', 'clank-catacombs', 'concordia', 'dominion', 'harmonies', 'lost-cities', 'sea-salt-paper', 'wingspan'].includes(value);
  }

  private async initialize(): Promise<AnalyticsClient | null> {
    if (!analyticsApi.enabled()) {
      return null;
    }
    try {
      const { isSupported, getAnalytics, logEvent } = await analyticsApi.load();
      if (!await isSupported()) {
        console.warn('Analytics is not supported in this browser.');
        return null;
      }
      return { instance: getAnalytics(firebaseApp), logEvent };
    } catch (error) {
      console.error('Unable to initialize analytics.', error);
      return null;
    }
  }

  private send(event: string, params?: Record<string, string>): void {
    void this.analytics.then((analytics) => {
      if (analytics) analytics.logEvent(analytics.instance, event, params);
    }).catch((error: unknown) => console.error('Unable to record analytics event.', error));
  }
}
