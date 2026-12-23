import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { GAMES, isGameSlug } from './games';

/** Decorative square tile for a game. Players use round initials instead, so the two never look alike. */
@Component({
  selector: 'app-game-icon',
  template: `
    @if (icon(); as icon) {
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <path [attr.d]="icon.shape" fill="#fff6dc" />
        <path [attr.d]="icon.accentShape" [attr.fill]="icon.accent" />
      </svg>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true', '[style.background]': 'icon()?.tile', '[style.--size.px]': 'size()' },
  styles: [`
    :host { display: grid; flex: none; place-items: center; width: var(--size); height: var(--size); border-radius: 25%; background: #6a776f; }
    svg { display: block; width: 70%; height: 70%; }
  `],
})
export class GameIconComponent {
  readonly slug = input.required<string>();
  readonly size = input(48);
  readonly icon = computed(() => {
    const slug = this.slug();
    return isGameSlug(slug) ? GAMES[slug].icon : null;
  });
}
