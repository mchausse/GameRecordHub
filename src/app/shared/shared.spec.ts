import { TestBed } from '@angular/core/testing';

import { GameIconComponent } from './game-icon.component';
import { gameName, GAME_SLUGS } from './games';
import { PlayerInitialComponent } from './player-initial.component';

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
    expect(new Set(shapes).size).toBe(10);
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
