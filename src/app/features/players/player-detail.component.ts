import { Component, OnInit, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { isForfeited } from '../../core/games/forfeits';
import { gameTotals } from '../../core/games/game-outcome';
import { GameRecordsService, GameSlug, SavedGame } from '../../core/games/game-records.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { SavedPlayer } from '../../core/players/player.models';
import { calculatePlayerRatings, PlayerRatings, STARTING_RATING } from '../../core/players/player-ratings';
import { gamesForPlayer, statsForPlayer } from '../../core/players/player-stats';
import { PlayersService } from '../../core/players/players.service';
import { GameIconComponent } from '../../shared/game-icon.component';
import { gameName } from '../../shared/games';
import { PlayerInitialComponent } from '../../shared/player-initial.component';

@Component({
  selector: 'app-player-detail',
  imports: [FormsModule, GameIconComponent, PlayerInitialComponent, RouterLink, TranslatePipe],
  templateUrl: './player-detail.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './player-detail.component.scss',
})
export class PlayerDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly playersService = inject(PlayersService);
  private readonly records = inject(GameRecordsService);
  readonly i18n = inject(I18nService);
  readonly player = signal<SavedPlayer | null>(null);
  readonly games = signal<SavedGame[]>([]);
  readonly ratings = signal<PlayerRatings | null>(null);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly stats = computed(() => statsForPlayer(this.player()?.id ?? '', this.games()));
  readonly playerGames = computed(() => gamesForPlayer(this.player()?.id ?? '', this.games()));
  readonly overallRating = computed(() => Math.round(this.ratings()?.overall ?? STARTING_RATING));
  readonly gameRatings = computed(() => {
    const ratings = this.ratings()?.games ?? {};
    return (Object.keys(ratings) as GameSlug[])
      .map((slug) => ({ slug, name: gameName(slug), rating: Math.round(ratings[slug]!) }))
      .sort((a, b) => a.name.localeCompare(b.name));
  });
  draftName = '';

  async ngOnInit(): Promise<void> {
    try {
      const id = this.route.snapshot.paramMap.get('playerId');
      const [players, games] = await Promise.all([this.playersService.list(), this.records.gamesForRatings()]);
      const player = players.find((item) => item.id === id);
      if (!player) {
        this.error.set(this.i18n.translate('Player not found.'));
        return;
      }
      this.ratings.set(calculatePlayerRatings(games).get(player.id) ?? null);
      this.player.set(player);
      this.games.set(games);
      this.draftName = player.name;
    } catch (error) {
      this.error.set(this.i18n.errorMessage(error, 'Unable to load your saved players. Please try again.'));
    } finally {
      this.loading.set(false);
    }
  }

  async renamePlayer(): Promise<void> {
    const player = this.player();
    if (!player || this.saving()) return;
    if (this.draftName.trim() === player.name) return;
    this.saving.set(true);
    this.error.set(null);
    try {
      await this.playersService.rename(player.id, this.draftName);
      const players = await this.playersService.list();
      const updated = players.find((item) => item.id === player.id);
      if (!updated) throw new Error('Player not found after rename.');
      this.player.set(updated);
      this.draftName = updated.name;
    } catch (error) {
      this.error.set(this.i18n.errorMessage(error, 'Unable to rename this player. Please try again.'));
    } finally {
      this.saving.set(false);
    }
  }

  gaveUp(game: SavedGame): boolean {
    return isForfeited(game) && game.forfeited.includes(this.playerIndex(game));
  }

  gameName(game: SavedGame): string {
    return gameName(game.gameSlug);
  }

  playerIndex(game: SavedGame): number {
    return game.playerIds?.indexOf(this.player()?.id ?? '') ?? -1;
  }

  playerScore(game: SavedGame): number | null {
    const index = this.playerIndex(game);
    if (index < 0) throw new Error('Player is not in this game.');
    return gameTotals(game)[index];
  }
}
