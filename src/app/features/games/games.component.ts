import { Component, computed, effect, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { GAME_PARAM } from '../../core/drafts/keep-sheet';
import { UnfinishedGame } from '../../core/drafts/unfinished-store';
import { UnfinishedGamesService } from '../../core/drafts/unfinished-games.service';
import { gameOutcome, GameSummary, gameTotals } from '../../core/games/game-outcome';
import { GameRecordsService, GameSlug } from '../../core/games/game-records.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { GUEST, MAX_SEATS, TableService } from '../../core/players/table.service';
import { GameIconComponent } from '../../shared/game-icon.component';
import { gameName, GAME_SLUGS, GAMES, maxPlayers } from '../../shared/games';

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
  private readonly unfinishedGames = inject(UnfinishedGamesService);
  readonly table = inject(TableService);
  readonly auth = inject(AuthService);
  readonly i18n = inject(I18nService);
  readonly gameName = gameName;
  readonly gameOutcome = gameOutcome;
  /** Totals that were never complete are left out, as a dash already separates the others. */
  readonly scoreLine = (game: GameSummary): string => gameTotals(game).filter((total) => total !== null).join('–');
  readonly guest = GUEST;
  readonly maxSeats = MAX_SEATS;
  readonly playersError = signal(false);
  readonly unfinished = computed(() => this.unfinishedGames.games().map((game) =>
    ({ ...game, date: new Date(game.updatedAt), params: { [GAME_PARAM]: game.id } })));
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
    return GAME_SLUGS
      .map((slug) => ({ slug, name: GAMES[slug].name, players: GAMES[slug].players, lastPlayed: lastPlayed.get(slug),
        crowded: this.table.seats().length > maxPlayers(slug) }))
      .filter(({ name }) => name.toLowerCase().includes(query));
  });

  constructor() {
    effect(() => {
      const uid = this.auth.user()?.uid;
      this.recent.set([]);
      this.recentError.set(false);
      this.recentLoading.set(!!uid);
      this.playersError.set(false);
      if (uid) {
        void this.loadRecent(uid);
        void this.loadPlayers(uid);
      }
    });
  }

  discard(game: UnfinishedGame): void {
    if (confirm(this.i18n.translate('Discard this unfinished game? This cannot be undone.'))) this.unfinishedGames.remove(game.id);
  }

  private async loadPlayers(uid: string): Promise<void> {
    try {
      await this.table.load();
    } catch (error) {
      console.error('Unable to load saved players.', error);
      if (this.auth.user()?.uid === uid) this.playersError.set(true);
    }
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
