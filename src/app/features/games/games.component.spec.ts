import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { GamesComponent } from './games.component';

describe('GamesComponent', () => {
  let fixture: ComponentFixture<GamesComponent>;

  beforeEach(async () => {
    localStorage.removeItem('game-record-hub-locale');
    await TestBed.configureTestingModule({
      imports: [GamesComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { user: signal({ displayName: 'Maxime' }) } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(GamesComponent);
    fixture.detectChanges();
  });

  afterEach(() => localStorage.removeItem('game-record-hub-locale'));

  it('shows links for all currently supported games', () => {
    const element = fixture.nativeElement as HTMLElement;
    const entries = Array.from(element.querySelectorAll<HTMLElement>('.game-entry'));
    expect(entries.map((entry) => [
      entry.querySelector('h2')?.textContent?.trim(),
      entry.querySelector('.game-card')?.getAttribute('href'),
      entry.querySelector('.leaderboard-link')?.getAttribute('href'),
    ])).toEqual([
      ['Castle Combo', '/games/castle-combo', '/leaderboards/castle-combo'],
      ['Concordia', '/games/concordia', '/leaderboards/concordia'],
      ['Dominion', '/games/dominion', '/leaderboards/dominion'],
      ['Lost Cities', '/games/lost-cities', '/leaderboards/lost-cities'],
      ['Sea Salt & Paper', '/games/sea-salt-paper', '/leaderboards/sea-salt-paper'],
      ['The Castles of Burgundy', '/games/castles-of-burgundy', '/leaderboards/castles-of-burgundy'],
    ]);
    expect(entries[3].querySelector('.leaderboard-link')?.getAttribute('aria-label')).toBe('View Lost Cities leaderboard');
  });

  it('switches the actual card and link order between ascending and descending', () => {
    const element = fixture.nativeElement as HTMLElement;
    const select = element.querySelector<HTMLSelectElement>('.sort-control select')!;
    const names = () => Array.from(element.querySelectorAll('.game-card h2'), (title) => title.textContent?.trim());
    const ascending = names();
    expect(select.value).toBe('asc');
    select.value = 'desc';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(names()).toEqual([...ascending].reverse());
    expect(element.querySelector('.game-entry .leaderboard-link')?.getAttribute('href')).toBe('/leaderboards/castles-of-burgundy');
    select.value = 'asc';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(names()).toEqual(ascending);
  });

  it('translates the sort control', () => {
    TestBed.inject(I18nService).setLocale('fr-CA');
    fixture.detectChanges();
    const label = (fixture.nativeElement as HTMLElement).querySelector('.sort-control')!;
    expect(label.textContent).toContain('Trier les jeux');
    expect(label.textContent).toContain('Ordre alphabétique (A–Z)');
    expect(label.textContent).toContain('Ordre alphabétique (Z–A)');
  });

  it('underlines the leaderboard label without underlining its arrow', () => {
    const links = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLAnchorElement>('.leaderboard-link');
    for (const link of links) {
      expect(getComputedStyle(link).textDecorationLine).toBe('none');
      expect(getComputedStyle(link.querySelector('.leaderboard-label')!).textDecorationLine).toBe('underline');
      expect(getComputedStyle(link.querySelector('.arrow')!).textDecorationLine).toBe('none');
    }
  });

  [
    ['en-CA', 'Game library'],
    ['en-US', 'Game library'],
    ['en-GB', 'Game library'],
    ['fr-CA', 'Ludothèque'],
    ['fr-FR', 'Ludothèque'],
    ['es', 'Biblioteca de juegos'],
    ['de', 'Spielebibliothek'],
  ].forEach(([locale, heading]) => {
    it(`renders the game library in ${locale}`, () => {
      TestBed.inject(I18nService).setLocale(locale);
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.eyebrow').textContent).toContain(heading);
    });
  });
});
