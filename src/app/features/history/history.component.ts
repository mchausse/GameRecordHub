import { Component, OnInit, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';

import { GameSummary, gameOutcome, gameTotals } from '../../core/games/game-outcome';
import { isForfeited } from '../../core/games/forfeits';
import { GameRecordsService } from '../../core/games/game-records.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { GameIconComponent } from '../../shared/game-icon.component';
import { gameName } from '../../shared/games';
import { PlayerInitialComponent } from '../../shared/player-initial.component';

@Component({
  selector: 'app-history',
  imports: [GameIconComponent, PlayerInitialComponent, RouterLink, TranslatePipe],
  templateUrl: './history.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './history.component.scss',
})
export class HistoryComponent implements OnInit {
  private readonly records = inject(GameRecordsService);
  readonly i18n = inject(I18nService);
  readonly games = signal<GameSummary[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly gameOutcome = gameOutcome;
  readonly gameTotals = gameTotals;
  readonly isForfeited = isForfeited;
  readonly playerId = signal<string | null>(null);
  /** Saved players only: a temporary name such as "Player 1" can be a different person each time. */
  readonly players = computed(() => {
    const names = new Map<string, string>();
    for (const game of this.games()) {
      game.playerIds?.forEach((id, index) => {
        if (id && !names.has(id)) names.set(id, game.playerNames[index]);
      });
    }
    return Array.from(names, ([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  });
  readonly days = computed(() => {
    const id = this.playerId();
    const format = new Intl.DateTimeFormat(this.i18n.locale(), { dateStyle: 'full' });
    const days = new Map<string, GameSummary[]>();
    for (const game of this.games()) {
      if (id && !game.playerIds?.includes(id)) continue;
      const date = format.format(game.completedAt);
      days.set(date, [...days.get(date) ?? [], game]);
    }
    return Array.from(days, ([date, games]) => ({ date, games }));
  });

  gameLabel(game: GameSummary): string {
    if (game.gameSlug === 'lost-cities' && !isForfeited(game)) {
      return this.i18n.translate('Lost Cities · {{count}} expeditions', {
        count: game.expeditionCount ?? 5,
      });
    }
    return gameName(game.gameSlug);
  }

  async ngOnInit(): Promise<void> {
    try {
      this.games.set(await this.records.summaries());
    } catch (error) {
      this.error.set(this.i18n.errorMessage(error, 'Unable to load your game history. Please try again.'));
    } finally {
      this.loading.set(false);
    }
  }
}
