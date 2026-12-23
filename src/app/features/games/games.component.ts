import { Component, computed, effect, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { gameOutcome, GameSummary, gameTotals } from '../../core/games/game-outcome';
import { GameRecordsService, GameSlug } from '../../core/games/game-records.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { GameIconComponent } from '../../shared/game-icon.component';
import { gameName, GAME_SLUGS, GAMES } from '../../shared/games';

/** Enough to find when most games were last played, without reading a long history. */
const RECENT_GAMES = 50;

@Component({
  selector: 'app-games',
  imports: [GameIconComponent, RouterLink, TranslatePipe],
  templateUrl: './games.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './games.component.scss',
})
export class GamesComponent {
  private readonly records = inject(GameRecordsService);
  readonly auth = inject(AuthService);
  readonly i18n = inject(I18nService);
  readonly gameName = gameName;
  readonly gameOutcome = gameOutcome;
  readonly gameTotals = gameTotals;
  readonly query = signal('');
  readonly recent = signal<GameSummary[]>([]);
  readonly recentLoading = signal(false);
  readonly recentError = signal(false);
  readonly games = computed(() => {
    const lastPlayed = new Map<GameSlug, Date>();
    for (const game of this.recent()) {
      if (!lastPlayed.has(game.gameSlug)) lastPlayed.set(game.gameSlug, game.completedAt);
    }
    const query = this.query().trim().toLowerCase();
    const collator = new Intl.Collator(this.i18n.locale(), { sensitivity: 'base' });
    return GAME_SLUGS
      .map((slug) => ({ slug, name: GAMES[slug].name, players: GAMES[slug].players, lastPlayed: lastPlayed.get(slug) }))
      .filter(({ name }) => name.toLowerCase().includes(query))
      .sort((a, b) => (b.lastPlayed?.getTime() ?? 0) - (a.lastPlayed?.getTime() ?? 0) || collator.compare(a.name, b.name));
  });

  constructor() {
    effect(() => {
      const uid = this.auth.user()?.uid;
      this.recent.set([]);
      this.recentError.set(false);
      this.recentLoading.set(!!uid);
      if (uid) void this.loadRecent(uid);
    });
  }

  private async loadRecent(uid: string): Promise<void> {
    const current = () => this.auth.user()?.uid === uid;
    try {
      const games = await this.records.recentGames(RECENT_GAMES);
      if (current()) this.recent.set(games);
    } catch (error) {
      console.error('Unable to load recent games.', error);
      if (current()) this.recentError.set(true);
    } finally {
      if (current()) this.recentLoading.set(false);
    }
  }
}
