import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

const GAMES = [
  { slug: 'clank-catacombs', name: 'Clank! Catacombs', tag: '2–4 players · Base game',
    description: 'Score artifacts, gold, cards and tokens after your dungeon escape.', action: 'Start score sheet' },
  { slug: 'azul', name: 'Azul', tag: '2–4 players · Base game',
    description: 'Add final wall bonuses to your score track.', action: 'Start score sheet' },
  { slug: 'harmonies', name: 'Harmonies', tag: '1–4 players · Base game',
    description: 'Add landscape and animal points.', action: 'Start score sheet' },
  { slug: 'wingspan', name: 'Wingspan', tag: '1–5 players · Base game',
    description: 'Add bird, goal, egg, food, and tucked card points.', action: 'Start score sheet' },
  { slug: 'lost-cities', name: 'Lost Cities', tag: '2 players · 3 rounds',
    description: 'Calculate all five expeditions, investments, bonuses, and the match winner.', action: 'Start score sheet' },
  { slug: 'sea-salt-paper', name: 'Sea Salt & Paper', tag: '2–4 players · Variable rounds',
    description: "Enter each round's score and automatically track totals toward the target.", action: 'Open score table' },
  { slug: 'castle-combo', name: 'Castle Combo', tag: '1–4 players · 3 × 3 grid',
    description: 'Record each card’s final score, Keys, and Gold tiebreak for every castle.', action: 'Score castle' },
  { slug: 'concordia', name: 'Concordia', tag: '2–5 players · Base game',
    description: 'Calculate deity scores or enter points manually.', action: 'Start score sheet' },
  { slug: 'castles-of-burgundy', name: 'The Castles of Burgundy', tag: '2–4 players · Base game',
    description: 'Calculate final scores from the score track and end-game bonuses.', action: 'Start score sheet' },
  { slug: 'dominion', name: 'Dominion', tag: '2–4 players · Base game',
    description: 'Calculate victory cards, Gardens, Curses, and expansion points.', action: 'Start score sheet' },
] as const;

@Component({
  selector: 'app-games',
  imports: [RouterLink, TranslatePipe],
  templateUrl: './games.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './games.component.scss',
})
export class GamesComponent {
  readonly auth = inject(AuthService);
  private readonly i18n = inject(I18nService);
  readonly sortOrder = signal<'asc' | 'desc'>('asc');
  readonly displayStyle = signal<'grid' | 'list'>('list');
  readonly games = computed(() => {
    const collator = new Intl.Collator(this.i18n.locale(), { sensitivity: 'base' });
    const direction = this.sortOrder() === 'asc' ? 1 : -1;
    return [...GAMES].sort((a, b) => direction * collator.compare(a.name, b.name));
  });

  setSortOrder(value: string): void {
    if (value !== 'asc' && value !== 'desc') throw new Error('Invalid game sort order.');
    this.sortOrder.set(value);
  }
}
