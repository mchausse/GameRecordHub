import { signal } from '@angular/core';
import { fakeAsync, flushMicrotasks, TestBed } from '@angular/core/testing';
import { NavigationEnd, Router } from '@angular/router';
import { Subject } from 'rxjs';

import { I18nService } from '../i18n/i18n.service';
import { analyticsApi, AnalyticsService } from './analytics.service';

describe('AnalyticsService', () => {
  const events = new Subject<NavigationEnd>();
  const locale = signal('en-US');

  beforeEach(() => {
    locale.set('en-US');
    spyOn(analyticsApi, 'enabled').and.returnValue(true);
    spyOn(analyticsApi, 'isSupported').and.resolveTo(true);
    spyOn(analyticsApi, 'getAnalytics').and.returnValue({} as never);
    spyOn(analyticsApi, 'logEvent');
    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: { events } },
        { provide: I18nService, useValue: { locale } },
      ],
    });
  });

  it('records visits, locale changes, valid score sheets and successful saves without player data', fakeAsync(() => {
    const service = TestBed.inject(AnalyticsService);
    TestBed.flushEffects();
    flushMicrotasks();
    events.next(new NavigationEnd(1, '/games/concordia?x=1', '/games/concordia?x=1'));
    events.next(new NavigationEnd(2, '/games/unknown', '/games/unknown'));
    locale.set('fr-CA');
    TestBed.flushEffects();
    service.saved('castle-combo');
    flushMicrotasks();

    expect(analyticsApi.logEvent).toHaveBeenCalledTimes(5);
    expect(analyticsApi.logEvent).toHaveBeenCalledWith(jasmine.anything(), 'site_visit', undefined);
    expect(analyticsApi.logEvent).toHaveBeenCalledWith(jasmine.anything(), 'language_used', { app_language: 'fr-CA' });
    expect(analyticsApi.logEvent).toHaveBeenCalledWith(jasmine.anything(), 'game_started', { game_slug: 'concordia' });
    expect(analyticsApi.logEvent).toHaveBeenCalledWith(jasmine.anything(), 'game_saved', { game_slug: 'castle-combo' });
  }));

  it('does not initialize or send events when tracking is disabled', fakeAsync(() => {
    (analyticsApi.enabled as jasmine.Spy).and.returnValue(false);
    TestBed.inject(AnalyticsService).saved('lost-cities');
    TestBed.flushEffects();
    flushMicrotasks();
    expect(analyticsApi.isSupported).not.toHaveBeenCalled();
    expect(analyticsApi.logEvent).not.toHaveBeenCalled();
  }));
});
