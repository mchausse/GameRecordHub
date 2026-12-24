import { Injectable, effect, inject, isDevMode } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import type { Analytics } from 'firebase/analytics';
import { filter } from 'rxjs';

import { environment } from '../../../environments/environment';
import { firebaseApp } from '../firebase/firebase';
import { GAMES, isGameSlug } from '../../shared/games';
import { ConsentService } from '../consent/consent.service';
import { I18nService } from '../i18n/i18n.service';

type AnalyticsSdk = Pick<typeof import('firebase/analytics'),
  'isSupported' | 'getAnalytics' | 'logEvent' | 'setConsent' | 'setAnalyticsCollectionEnabled'>;
type AnalyticsClient = { instance: Analytics } & Pick<AnalyticsSdk, 'logEvent' | 'setAnalyticsCollectionEnabled'>;

export function shouldEnableAnalytics(qa: boolean, development: boolean, hasMeasurementId: boolean, hostname: string): boolean {
  return !qa && !development && hasMeasurementId && !['localhost', '127.0.0.1', '::1'].includes(hostname);
}

export const analyticsApi = {
  enabled: () => shouldEnableAnalytics(environment.qa, isDevMode(), 'measurementId' in environment.firebase, location.hostname),
  load: (): Promise<AnalyticsSdk> => import('firebase/analytics'),
};

/** Nothing is downloaded or sent, and no cookie is set, unless the visitor agreed. */
@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  private readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  private readonly consent = inject(ConsentService);
  private analytics: Promise<AnalyticsClient | null> | null = null;
  private visitSent = false;
  /** The sheet on screen, until its opening is counted. */
  private openedSheet: string | null = null;

  constructor() {
    effect(() => {
      if (this.consent.choice() === 'granted') this.start();
      else this.stop();
    });
    effect(() => this.send('language_used', { app_language: this.i18n.locale() }));
    this.router.events.pipe(filter((event) => event instanceof NavigationEnd)).subscribe((event) => {
      const path = (event as NavigationEnd).urlAfterRedirects.split(/[?#]/)[0];
      const slug = path.startsWith('/games/') ? path.slice('/games/'.length) : '';
      this.openedSheet = isGameSlug(slug) ? slug : null;
      this.countOpenedSheet();
    });
  }

  saved(game: keyof typeof GAMES): void {
    this.send('game_saved', { game_slug: game });
  }

  private start(): void {
    this.setCollection(true);
    if (!this.visitSent) this.send('site_visit');
    this.visitSent = true;
    this.countOpenedSheet();
  }

  private stop(): void {
    this.setCollection(false);
  }

  private setCollection(enabled: boolean): void {
    // Without a client, nothing was ever collected on this page.
    void this.analytics?.then((analytics) => {
      analytics?.setAnalyticsCollectionEnabled(analytics.instance, enabled);
      if (!enabled) this.consent.clearCookies();
    });
  }

  private countOpenedSheet(): void {
    if (!this.openedSheet || this.consent.choice() !== 'granted') return;
    this.send('game_started', { game_slug: this.openedSheet });
    this.openedSheet = null;
  }

  private async initialize(): Promise<AnalyticsClient | null> {
    if (!analyticsApi.enabled()) {
      return null;
    }
    try {
      const { isSupported, getAnalytics, logEvent, setConsent, setAnalyticsCollectionEnabled } = await analyticsApi.load();
      if (!await isSupported()) {
        console.warn('Analytics is not supported in this browser.');
        return null;
      }
      // Visitors only agree to statistics, never to advertising.
      setConsent({ analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
      return { instance: getAnalytics(firebaseApp), logEvent, setAnalyticsCollectionEnabled };
    } catch (error) {
      console.error('Unable to initialize analytics.', error);
      return null;
    }
  }

  private send(event: string, params?: Record<string, string>): void {
    if (this.consent.choice() !== 'granted') return;
    this.analytics ??= this.initialize();
    void this.analytics.then((analytics) => {
      // The visitor may have changed their mind while this was loading.
      if (analytics && this.consent.choice() === 'granted') analytics.logEvent(analytics.instance, event, params);
    }).catch((error: unknown) => console.error('Unable to record analytics event.', error));
  }
}
