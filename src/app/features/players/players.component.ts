import { Component, OnInit, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { GameRecordsService, SavedGame } from '../../core/games/game-records.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { SavedPlayer } from '../../core/players/player.models';
import { statsForPlayer } from '../../core/players/player-stats';
import { calculatePlayerRatings, PlayerRatings, STARTING_RATING } from '../../core/players/player-ratings';
import { PlayersService } from '../../core/players/players.service';
import { PlayerInitialComponent } from '../../shared/player-initial.component';

@Component({
  selector: 'app-players',
  imports: [FormsModule, PlayerInitialComponent, RouterLink, TranslatePipe],
  templateUrl: './players.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './players.component.scss',
})
export class PlayersComponent implements OnInit {
  private readonly playersService = inject(PlayersService);
  private readonly records = inject(GameRecordsService);
  private readonly i18n = inject(I18nService);
  readonly players = signal<SavedPlayer[]>([]);
  readonly games = signal<SavedGame[]>([]);
  readonly ratings = signal<Map<string, PlayerRatings>>(new Map());
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  /** Best rating first. Players without a rated game come last and have no place. */
  readonly standings = computed(() => {
    const rows = this.players().map((player) => {
      const overall = this.ratings().get(player.id)?.overall;
      return {
        player, rated: overall !== undefined, rating: Math.round(overall ?? STARTING_RATING),
        stats: statsForPlayer(player.id, this.games()),
      };
    }).sort((a, b) => Number(b.rated) - Number(a.rated) || b.rating - a.rating || a.player.name.localeCompare(b.player.name));
    return rows.map((row) => ({
      ...row, place: row.rated ? rows.findIndex(({ rating }) => rating === row.rating) + 1 : null,
    }));
  });
  newPlayerName = '';

  async ngOnInit(): Promise<void> {
    try {
      const [players, games] = await Promise.all([this.playersService.list(), this.records.gamesForRatings()]);
      this.ratings.set(calculatePlayerRatings(games));
      this.players.set(players);
      this.games.set(games);
    } catch (error) {
      this.error.set(this.i18n.errorMessage(error, 'Unable to load your saved players. Please try again.'));
    } finally {
      this.loading.set(false);
    }
  }

  async createPlayer(): Promise<void> {
    if (this.saving()) return;
    this.saving.set(true);
    this.error.set(null);
    try {
      const player = await this.playersService.create({ name: this.newPlayerName });
      this.players.update((players) => [...players, player].sort((a, b) => a.name.localeCompare(b.name)));
      this.newPlayerName = '';
    } catch (error) {
      this.error.set(this.i18n.errorMessage(error, 'Unable to create this player. Please try again.'));
    } finally {
      this.saving.set(false);
    }
  }
}
