import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { GameIconComponent } from './game-icon.component';
import { gameName, GAME_SLUGS } from './games';
import { PlayerInitialComponent } from './player-initial.component';
import { SavedPlayer } from '../core/players/player.models';
import { selectPlayer } from './select-player';

describe('game icons and player initials', () => {
  function initial(name: string): HTMLElement {
    const fixture = TestBed.createComponent(PlayerInitialComponent);
    fixture.componentRef.setInput('name', name);
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  it('draws a different decorative icon for every game', () => {
    const shapes = GAME_SLUGS.map((slug) => {
      const fixture = TestBed.createComponent(GameIconComponent);
      fixture.componentRef.setInput('slug', slug);
      fixture.detectChanges();
      expect(fixture.nativeElement.getAttribute('aria-hidden')).toBe('true');
      return fixture.nativeElement.querySelector('path').getAttribute('d');
    });
    expect(new Set(shapes).size).toBe(GAME_SLUGS.length);
  });

  it('keeps unknown games readable', () => {
    const fixture = TestBed.createComponent(GameIconComponent);
    fixture.componentRef.setInput('slug', 'future-game');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('svg')).toBeNull();
    expect(gameName('future-game')).toBe('future-game');
    expect(gameName('toString')).toBe('toString');
    expect(gameName('azul')).toBe('Azul');
  });

  it('shows one round initial per player with a stable color', () => {
    expect(initial(' élodie').textContent).toBe('É');
    expect(initial('').textContent).toBe('?');
    expect(initial('Ada').style.background).toBe(initial(' ada ').style.background);
    expect(getComputedStyle(initial('Ada')).borderRadius).toBe('50%');
  });
});

describe('selectPlayer', () => {
  it('frees a hidden seat when its player sits somewhere else', () => {
    const saved = [{ id: 'ada', name: 'Ada' }, { id: 'mia', name: 'Mia' }] as SavedPlayer[];
    const seats = { playerCount: signal(4), playerIds: signal<Array<string | null>>([null, null, null, null]), savedPlayers: signal(saved) };
    const names = signal(['Player 1', 'Player 2', 'Player 3', 'Player 4']);
    selectPlayer(seats, names, 2, 'mia');
    selectPlayer(seats, names, 3, 'ada');
    seats.playerCount.set(2);
    selectPlayer(seats, names, 0, 'ada');
    expect(seats.playerIds()).toEqual(['ada', null, 'mia', null]);
    expect(names()).toEqual(['Ada', 'Player 2', 'Mia', 'Player 4']);
    selectPlayer(seats, names, 0, '');
    expect(seats.playerIds()).toEqual([null, null, 'mia', null]);
    expect(names()[0]).toBe('Player 1');
  });
});
