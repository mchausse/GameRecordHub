import { signal } from '@angular/core';
import { fakeAsync, flushMicrotasks, TestBed } from '@angular/core/testing';
import { NavigationEnd, Router } from '@angular/router';
import { Subject } from 'rxjs';

import { firebaseApp } from '../firebase/firebase';
import { ConsentChoice, ConsentService } from '../consent/consent.service';
import { I18nService } from '../i18n/i18n.service';
import { analyticsApi, AnalyticsService, shouldEnableAnalytics } from './analytics.service';

describe('AnalyticsService', () => {
  let events: Subject<NavigationEnd>;
  const locale = signal('en-US');
  const choice = signal<ConsentChoice | null>('granted');
  const clearCookies = jasmine.createSpy('clearCookies');
  const sdk = {
    setConsent: jasmine.createSpy('setConsent'),
    setAnalyticsCollectionEnabled: jasmine.createSpy('setAnalyticsCollectionEnabled'),
    isSupported: jasmine.createSpy('isSupported'),
    getAnalytics: jasmine.createSpy('getAnalytics'),
    logEvent: jasmine.createSpy('logEvent'),
  };

  beforeEach(() => {
    events = new Subject<NavigationEnd>();
    locale.set('en-US');
    choice.set('granted');
    clearCookies.calls.reset();
    sdk.setConsent.calls.reset();
    sdk.setAnalyticsCollectionEnabled.calls.reset();
    sdk.isSupported.calls.reset();
    sdk.getAnalytics.calls.reset();
    sdk.logEvent.calls.reset();
    sdk.logEvent.and.stub();
    sdk.isSupported.and.resolveTo(true);
    sdk.getAnalytics.and.returnValue({ app: firebaseApp });
    spyOn(analyticsApi, 'enabled').and.returnValue(true);
    spyOn(analyticsApi, 'load').and.resolveTo(sdk);
    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: { events } },
        { provide: ConsentService, useValue: { choice, clearCookies } },
        { provide: I18nService, useValue: { locale } },
      ],
    });
  });

  it('records visits, locale changes, valid score sheets and successful saves without player data', fakeAsync(() => {
    const service = TestBed.inject(AnalyticsService);
    TestBed.flushEffects();
    flushMicrotasks();
    events.next(new NavigationEnd(1, '/games/concordia?x=1', '/games/concordia?x=1'));
    events.next(new NavigationEnd(3, '/games/dominion', '/games/dominion'));
    events.next(new NavigationEnd(2, '/games/unknown', '/games/unknown'));
    locale.set('fr-CA');
    TestBed.flushEffects();
    service.saved('castle-combo');
    flushMicrotasks();

    expect(sdk.logEvent).toHaveBeenCalledTimes(6);
    expect(sdk.logEvent).toHaveBeenCalledWith(jasmine.anything(), 'site_visit', undefined);
    expect(sdk.logEvent).toHaveBeenCalledWith(jasmine.anything(), 'language_used', { app_language: 'fr-CA' });
    expect(sdk.logEvent).toHaveBeenCalledWith(jasmine.anything(), 'game_started', { game_slug: 'concordia' });
    expect(sdk.logEvent).toHaveBeenCalledWith(jasmine.anything(), 'game_started', { game_slug: 'dominion' });
    expect(sdk.logEvent).toHaveBeenCalledWith(jasmine.anything(), 'game_saved', { game_slug: 'castle-combo' });
  }));

  it('does not initialize or send events when tracking is disabled', fakeAsync(() => {
    (analyticsApi.enabled as jasmine.Spy).and.returnValue(false);
    TestBed.inject(AnalyticsService).saved('lost-cities');
    TestBed.flushEffects();
    flushMicrotasks();
    expect(analyticsApi.load).not.toHaveBeenCalled();
    expect(sdk.logEvent).not.toHaveBeenCalled();
  }));

  function settle(): void {
    TestBed.flushEffects();
    flushMicrotasks();
  }

  const sent = () => sdk.logEvent.calls.allArgs().map(([, event]) => event);

  for (const answer of [null, 'denied'] as const) {
    it(`does not even download the SDK when the answer is ${answer}`, fakeAsync(() => {
      choice.set(answer);
      const service = TestBed.inject(AnalyticsService);
      settle();
      events.next(new NavigationEnd(1, '/games/azul', '/games/azul'));
      locale.set('de');
      service.saved('azul');
      settle();
      expect(analyticsApi.load).not.toHaveBeenCalled();
    }));
  }

  it('counts the visit, language and open sheet once the visitor agrees', fakeAsync(() => {
    choice.set(null);
    TestBed.inject(AnalyticsService);
    events.next(new NavigationEnd(1, '/games/azul', '/games/azul'));
    events.next(new NavigationEnd(2, '/games/concordia', '/games/concordia'));
    settle();
    choice.set('granted');
    settle();
    expect(sent().sort()).toEqual(['game_started', 'language_used', 'site_visit']);
    expect(sdk.logEvent).toHaveBeenCalledWith(jasmine.anything(), 'game_started', { game_slug: 'concordia' });
    expect(sdk.setConsent).toHaveBeenCalledBefore(sdk.getAnalytics);
    expect(sdk.setConsent.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({
      ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
    }));
  }));

  it('stops and clears cookies when consent is withdrawn, and counts one visit if it returns', fakeAsync(() => {
    const service = TestBed.inject(AnalyticsService);
    settle();
    choice.set('denied');
    settle();
    expect(sdk.setAnalyticsCollectionEnabled.calls.mostRecent().args[1]).toBeFalse();
    expect(clearCookies).toHaveBeenCalled();
    sdk.logEvent.calls.reset();
    service.saved('azul');
    settle();
    expect(sdk.logEvent).not.toHaveBeenCalled();
    choice.set('granted');
    settle();
    expect(sdk.setAnalyticsCollectionEnabled.calls.mostRecent().args[1]).toBeTrue();
    expect(sent()).not.toContain('site_visit');
  }));

  it('sends nothing when consent is withdrawn while the SDK is loading', fakeAsync(() => {
    TestBed.inject(AnalyticsService);
    TestBed.flushEffects();
    choice.set('denied');
    settle();
    expect(sdk.logEvent).not.toHaveBeenCalled();
  }));

  it('disables QA tracking even when a measurement ID is present', () => {
    expect(shouldEnableAnalytics(true, false, true, 'qa.example.com')).toBeFalse();
    expect(shouldEnableAnalytics(false, false, true, 'example.com')).toBeTrue();
  });

  it('reports an SDK loading failure without sending events', fakeAsync(() => {
    const error = new Error('SDK unavailable');
    (analyticsApi.load as jasmine.Spy).and.rejectWith(error);
    spyOn(console, 'error');
    TestBed.inject(AnalyticsService).saved('lost-cities');
    TestBed.flushEffects();
    flushMicrotasks();
    expect(console.error).toHaveBeenCalledWith('Unable to initialize analytics.', error);
    expect(sdk.logEvent).not.toHaveBeenCalled();
  }));

  it('reports event logging failures without interrupting the app', fakeAsync(() => {
    const error = new Error('Event unavailable');
    sdk.logEvent.and.throwError(error);
    spyOn(console, 'error');
    TestBed.inject(AnalyticsService).saved('lost-cities');
    flushMicrotasks();
    expect(console.error).toHaveBeenCalledWith('Unable to record analytics event.', error);
  }));
});
