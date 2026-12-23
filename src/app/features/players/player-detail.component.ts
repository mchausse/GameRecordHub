import { Component, OnInit, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { GameRecordsService, GameSlug, SavedGame } from '../../core/games/game-records.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { SavedPlayer } from '../../core/players/player.models';
import { calculatePlayerRatings, PlayerRatings, STARTING_RATING } from '../../core/players/player-ratings';
import { gamesForPlayer, statsForPlayer } from '../../core/players/player-stats';
import { PlayersService } from '../../core/players/players.service';

const GAME_NAMES: Record<GameSlug, string> = {
  'lost-cities': 'Lost Cities', 'sea-salt-paper': 'Sea Salt & Paper', 'castle-combo': 'Castle Combo',
  concordia: 'Concordia', 'castles-of-burgundy': 'The Castles of Burgundy', dominion: 'Dominion',
  azul: 'Azul', harmonies: 'Harmonies', wingspan: 'Wingspan', 'clank-catacombs': 'Clank! Catacombs',
};

@Component({
  selector: 'app-player-detail',
  imports: [FormsModule, RouterLink, TranslatePipe],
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
      .map((slug) => ({ slug, name: GAME_NAMES[slug], rating: Math.round(ratings[slug]!) }))
      .sort((a, b) => a.name.localeCompare(b.name));
  });
  draftName = '';

  async ngOnInit(): Promise<void> {
    try {
      const id = this.route.snapshot.paramMap.get('playerId');
      const [players, games] = await Promise.all([this.playersService.list(), this.records.history()]);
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
    if (!player) return;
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

  gameName(game: SavedGame): string {
    return GAME_NAMES[game.gameSlug];
  }

  playerIndex(game: SavedGame): number {
    return game.playerIds?.indexOf(this.player()?.id ?? '') ?? -1;
  }

  playerScore(game: SavedGame): number {
    const index = this.playerIndex(game);
    if (index < 0) throw new Error('Player is not in this game.');
    return game.gameSlug === 'lost-cities'
      ? index === 0 ? game.totals.player1 : game.totals.player2
      : game.totals[index];
  }
}
