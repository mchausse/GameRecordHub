import { Component, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { GameRecordsService, SavedGame } from '../../core/games/game-records.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { PlayerStats, SavedPlayer } from '../../core/players/player.models';
import { statsForPlayer } from '../../core/players/player-stats';
import { calculatePlayerRatings, PlayerRatings, STARTING_RATING } from '../../core/players/player-ratings';
import { PlayersService } from '../../core/players/players.service';

@Component({
  selector: 'app-players',
  imports: [FormsModule, RouterLink, TranslatePipe],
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
  newPlayerName = '';

  async ngOnInit(): Promise<void> {
    try {
      const [players, games] = await Promise.all([this.playersService.list(), this.records.history()]);
      this.ratings.set(calculatePlayerRatings(games));
      this.players.set(players);
      this.games.set(games);
    } catch (error) {
      this.error.set(this.i18n.errorMessage(error, 'Unable to load your saved players. Please try again.'));
    } finally {
      this.loading.set(false);
    }
  }

  stats(playerId: string): PlayerStats {
    return statsForPlayer(playerId, this.games());
  }

  overallRating(playerId: string): number {
    return Math.round(this.ratings().get(playerId)?.overall ?? STARTING_RATING);
  }

  async createPlayer(): Promise<void> {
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
