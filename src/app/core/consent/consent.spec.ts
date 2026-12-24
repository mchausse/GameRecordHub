import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { ConsentBannerComponent } from './consent-banner.component';
import { CONSENT_KEY, CONSENT_LIFETIME, ConsentService } from './consent.service';
import { CookieSettingsComponent } from './cookie-settings.component';

describe('Cookie consent', () => {
  let original: string | null;

  beforeEach(() => {
    original = localStorage.getItem(CONSENT_KEY);
    localStorage.removeItem(CONSENT_KEY);
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  afterEach(() => {
    if (original === null) localStorage.removeItem(CONSENT_KEY);
    else localStorage.setItem(CONSENT_KEY, original);
    document.cookie = '_ga=; path=/; max-age=0';
    document.cookie = 'other=; path=/; max-age=0';
  });

  const store = (analytics: string, age: number) =>
    localStorage.setItem(CONSENT_KEY, JSON.stringify({ analytics, at: Date.now() - age }));

  it('asks until answered and remembers either answer', () => {
    for (const choice of ['granted', 'denied'] as const) {
      localStorage.removeItem(CONSENT_KEY);
      TestBed.resetTestingModule();
      const consent = TestBed.inject(ConsentService);
      expect(consent.choice()).toBeNull();
      expect(consent.asking()).toBeTrue();
      consent.choose(choice);
      expect(consent.asking()).toBeFalse();
      TestBed.resetTestingModule();
      expect(TestBed.inject(ConsentService).choice()).toBe(choice);
    }
  });

  it('asks again when the answer is old, from the future or unreadable', () => {
    for (const write of [
      () => store('granted', CONSENT_LIFETIME), () => store('granted', -60_000), () => store('maybe', 0),
      () => localStorage.setItem(CONSENT_KEY, 'granted'), () => localStorage.setItem(CONSENT_KEY, '{"analytics":"granted"}'),
    ]) {
      write();
      TestBed.resetTestingModule();
      expect(TestBed.inject(ConsentService).choice()).withContext(localStorage.getItem(CONSENT_KEY)!).toBeNull();
    }
    store('granted', CONSENT_LIFETIME - 60_000);
    TestBed.resetTestingModule();
    expect(TestBed.inject(ConsentService).choice()).toBe('granted');
  });

  it('removes statistics cookies left from before the question, and no others', () => {
    document.cookie = '_ga=1; path=/';
    document.cookie = 'other=1; path=/';
    TestBed.inject(ConsentService);
    expect(document.cookie).not.toContain('_ga=');
    expect(document.cookie).toContain('other=1');
  });

  it('follows an answer given in another tab', () => {
    const consent = TestBed.inject(ConsentService);
    consent.choose('granted');
    store('denied', 0);
    dispatchEvent(new StorageEvent('storage', { key: 'unrelated' }));
    expect(consent.choice()).toBe('granted');
    dispatchEvent(new StorageEvent('storage', { key: CONSENT_KEY }));
    expect(consent.choice()).toBe('denied');
  });

  it('applies the answer when the browser blocks storage', () => {
    spyOn(console, 'error');
    spyOn(Storage.prototype, 'getItem').and.throwError('blocked');
    spyOn(Storage.prototype, 'setItem').and.throwError('blocked');
    const consent = TestBed.inject(ConsentService);
    consent.choose('denied');
    expect(consent.choice()).toBe('denied');
    expect(consent.asking()).toBeFalse();
  });

  it('gives both answers the same weight and does not take the focus on arrival', () => {
    const fixture = TestBed.createComponent(ConsentBannerComponent);
    const element: HTMLElement = fixture.nativeElement;
    document.body.appendChild(element);
    fixture.detectChanges();
    const [decline, accept] = Array.from(element.querySelectorAll('button'));
    for (const property of ['backgroundColor', 'color', 'fontSize', 'fontWeight', 'height'] as const) {
      expect(getComputedStyle(decline)[property]).withContext(property).toBe(getComputedStyle(accept)[property]);
    }
    expect(element.contains(document.activeElement)).toBeFalse();
    expect(element.querySelector('a')!.getAttribute('href')).toBe('/privacy');
    decline.click();
    expect(TestBed.inject(ConsentService).choice()).toBe('denied');
  });

  it('reopens from the footer, takes the focus and gives it back', () => {
    const consent = TestBed.inject(ConsentService);
    consent.choose('granted');
    const settings = TestBed.createComponent(CookieSettingsComponent);
    document.body.appendChild(settings.nativeElement);
    settings.detectChanges();
    const link: HTMLButtonElement = settings.nativeElement.querySelector('button');
    link.click();
    expect(consent.asking()).toBeTrue();
    expect(consent.choice()).toBe('granted');
    const banner = TestBed.createComponent(ConsentBannerComponent);
    // Creating a second component removed the first one from the page.
    document.body.append(settings.nativeElement, banner.nativeElement);
    banner.detectChanges();
    expect(document.activeElement).toBe(banner.nativeElement.querySelector('section'));
    banner.nativeElement.querySelector('button').click();
    expect(consent.choice()).toBe('denied');
    expect(consent.asking()).toBeFalse();
    expect(document.activeElement).toBe(link);
  });
});
