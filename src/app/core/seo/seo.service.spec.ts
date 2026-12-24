import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NavigationEnd, Router } from '@angular/router';
import { Subject } from 'rxjs';

import { I18nService } from '../i18n/i18n.service';
import seo from './pages.json';
import { SeoService } from './seo.service';

describe('SeoService', () => {
  let page: Document;
  let events: Subject<NavigationEnd>;
  let originalLocale: string | null;
  let originalLang: string;

  beforeEach(() => {
    originalLocale = localStorage.getItem('game-record-hub-locale');
    originalLang = document.documentElement.lang;
    localStorage.removeItem('game-record-hub-locale');
    page = document.implementation.createHTMLDocument();
    events = new Subject<NavigationEnd>();
    TestBed.configureTestingModule({
      providers: [
        { provide: DOCUMENT, useValue: page },
        { provide: Router, useValue: { url: '/', events } },
      ],
    });
    TestBed.inject(SeoService);
    TestBed.flushEffects();
  });

  afterEach(() => {
    if (originalLocale === null) localStorage.removeItem('game-record-hub-locale');
    else localStorage.setItem('game-record-hub-locale', originalLocale);
    document.documentElement.lang = originalLang;
  });

  function navigate(url: string): void {
    events.next(new NavigationEnd(1, url, url));
    TestBed.flushEffects();
  }

  for (const entry of seo.pages) {
    it(`sets unique public metadata for ${entry.path}`, () => {
      navigate(`${entry.path}?source=test#score`);
      expect(page.title).toBe(entry.title);
      expect(page.head.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(entry.description);
      expect(page.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('index, follow');
      expect(page.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(seo.origin + entry.path);
      expect(page.head.querySelector('meta[property="og:url"]')?.getAttribute('content')).toBe(seo.origin + entry.path);
      expect(page.head.querySelector('meta[property="og:title"]')?.getAttribute('content')).toBe(entry.title);
      expect(page.head.querySelector('meta[name="twitter:description"]')?.getAttribute('content')).toBe(entry.description);
    });
  }

  it('updates titles and descriptions when the language changes', async () => {
    navigate('/games/lost-cities');
    await TestBed.inject(I18nService).setLocale('fr-CA');
    TestBed.flushEffects();
    expect(page.title).toBe('Calculateur de score Lost Cities | GameRecordHub');
    expect(page.head.querySelector('meta[name="description"]')?.getAttribute('content')).toContain('expéditions');
    expect(page.head.querySelector('link[rel="canonical"]')?.getAttribute('href'))
      .toBe('https://gamerecordhub.party/games/lost-cities');
  });

  for (const path of ['/history', '/history/private-id', '/leaderboards/lost-cities', '/players', '/players/private-id', '/admin', '/login', '/account', '/unknown']) {
    it(`keeps ${path} out of search indexes without exposing route data`, () => {
      navigate(path);
      expect(page.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, nofollow');
      expect(page.head.querySelector('link[rel="canonical"]')).toBeNull();
      expect(page.head.querySelector('meta[property="og:url"]')).toBeNull();
      expect(page.title).not.toContain('private-id');
      navigate('/games/concordia');
      expect(page.head.querySelector('link[rel="canonical"]')?.getAttribute('href'))
        .toBe('https://gamerecordhub.party/games/concordia');
    });
  }

  it('ignores trailing slashes', () => {
    for (const url of ['/games/lost-cities/', '/games/lost-cities///?source=test']) {
      navigate('/');
      navigate(url);
      expect(page.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(`${seo.origin}/games/lost-cities`);
    }
    navigate('//');
    expect(page.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(`${seo.origin}/games`);
  });
});
