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
      ['Azul', '/games/azul', '/leaderboards/azul'],
      ['Castle Combo', '/games/castle-combo', '/leaderboards/castle-combo'],
      ['Clank! Catacombs', '/games/clank-catacombs', '/leaderboards/clank-catacombs'],
      ['Concordia', '/games/concordia', '/leaderboards/concordia'],
      ['Dominion', '/games/dominion', '/leaderboards/dominion'],
      ['Harmonies', '/games/harmonies', '/leaderboards/harmonies'],
      ['Lost Cities', '/games/lost-cities', '/leaderboards/lost-cities'],
      ['Sea Salt & Paper', '/games/sea-salt-paper', '/leaderboards/sea-salt-paper'],
      ['The Castles of Burgundy', '/games/castles-of-burgundy', '/leaderboards/castles-of-burgundy'],
      ['Wingspan', '/games/wingspan', '/leaderboards/wingspan'],
    ]);
    expect(entries[6].querySelector('.leaderboard-link')?.getAttribute('aria-label')).toBe('View Lost Cities leaderboard');
  });

  it('describes the score calculator in English and French', () => {
    const title = () => fixture.nativeElement.querySelector('.page-head h1').textContent.trim();
    expect(title()).toBe('Score your favorite games.');
    TestBed.inject(I18nService).setLocale('fr-CA');
    fixture.detectChanges();
    expect(title()).toBe('Calculez les scores de vos jeux favoris.');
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
    expect(element.querySelector('.game-entry .leaderboard-link')?.getAttribute('href')).toBe('/leaderboards/wingspan');
    select.value = 'asc';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(names()).toEqual(ascending);
  });

  it('switches between grid and list while keeping sorted game and leaderboard links', () => {
    const element = fixture.nativeElement as HTMLElement;
    const library = element.querySelector<HTMLElement>('.library')!;
    const buttons = element.querySelectorAll<HTMLButtonElement>('.view-control button');
    const select = element.querySelector<HTMLSelectElement>('.sort-control select')!;
    expect(library.classList.contains('list-view')).toBeTrue();
    expect(buttons[0].getAttribute('aria-pressed')).toBe('false');
    expect(buttons[1].getAttribute('aria-pressed')).toBe('true');

    buttons[0].click();
    select.value = 'desc';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(library.classList.contains('list-view')).toBeFalse();
    expect(buttons[0].getAttribute('aria-pressed')).toBe('true');
    expect(buttons[1].getAttribute('aria-pressed')).toBe('false');

    buttons[1].click();
    fixture.detectChanges();
    expect(library.classList.contains('list-view')).toBeTrue();
    expect(buttons[1].getAttribute('aria-pressed')).toBe('true');
    expect(buttons[0].getAttribute('aria-pressed')).toBe('false');
    const entries = Array.from(library.querySelectorAll<HTMLElement>('.game-entry'));
    expect(entries.length).toBe(10);
    expect(entries[0].querySelector('h2')?.textContent).toBe('Wingspan');
    expect(entries[0].querySelector('.game-card')?.getAttribute('href')).toBe('/games/wingspan');
    expect(entries[0].querySelector('.leaderboard-link')?.getAttribute('href')).toBe('/leaderboards/wingspan');
    expect(getComputedStyle(entries[0].querySelector<HTMLElement>('.cover')!).display).toBe('none');

    expect(select.value).toBe('desc');
  });

  it('translates the sort control', () => {
    TestBed.inject(I18nService).setLocale('fr-CA');
    fixture.detectChanges();
    const label = (fixture.nativeElement as HTMLElement).querySelector('.sort-control')!;
    expect(label.textContent).toContain('Trier les jeux');
    expect(label.textContent).toContain('Ordre alphabétique (A–Z)');
    expect(label.textContent).toContain('Ordre alphabétique (Z–A)');
    const display = (fixture.nativeElement as HTMLElement).querySelector('.view-control')!;
    expect(display.getAttribute('aria-label')).toBe('Mode d’affichage');
    expect(display.textContent).toContain('Grille');
    expect(display.textContent).toContain('Liste');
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
