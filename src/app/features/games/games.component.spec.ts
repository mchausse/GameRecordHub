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
    const links = Array.from(element.querySelectorAll<HTMLAnchorElement>('.game-card'));
    expect(links.length).toBe(6);
    expect(links[0].textContent).toContain('Lost Cities');
    expect(links[1].textContent).toContain('Sea Salt & Paper');
    expect(links[1].getAttribute('href')).toContain('/games/sea-salt-paper');
    expect(links[2].textContent).toContain('Castle Combo');
    expect(links[3].textContent).toContain('Concordia');
    expect(links[3].getAttribute('href')).toContain('/games/concordia');
    expect(links[4].textContent).toContain('The Castles of Burgundy');
    expect(links[4].getAttribute('href')).toContain('/games/castles-of-burgundy');
    expect(links[5].textContent).toContain('Dominion');
    expect(links[5].getAttribute('href')).toContain('/games/dominion');
    const leaderboards = Array.from(element.querySelectorAll<HTMLAnchorElement>('.leaderboard-link'));
    expect(leaderboards.map((link) => link.getAttribute('href'))).toEqual([
      '/leaderboards/lost-cities', '/leaderboards/sea-salt-paper',
      '/leaderboards/castle-combo', '/leaderboards/concordia', '/leaderboards/castles-of-burgundy', '/leaderboards/dominion',
    ]);
    expect(leaderboards[0].getAttribute('aria-label')).toBe('View Lost Cities leaderboard');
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
