import { Component, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { keepThroughSignIn } from '../../core/drafts/sign-in-draft.service';
import { GameRecordsService } from '../../core/games/game-records.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { SavedPlayer } from '../../core/players/player.models';
import { PlayersService } from '../../core/players/players.service';
import { ClearOnFocusDirective, ClearOnFocusNumberAccessor } from '../../shared/clear-on-focus.directive';
import {
  CastleComboPlayerScore,
  castleComboTotal,
  determineCastleComboWinner,
  emptyCastleComboScore,
} from './castle-combo.models';

@Component({
  selector: 'app-castle-combo',
  imports: [FormsModule, RouterLink, TranslatePipe, ClearOnFocusDirective, ClearOnFocusNumberAccessor],
  templateUrl: './castle-combo.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './castle-combo.component.scss',
})
export class CastleComboComponent implements OnInit {
  private readonly records = inject(GameRecordsService);
  private readonly playersService = inject(PlayersService);
  private readonly router = inject(Router);
  readonly auth = inject(AuthService);
  readonly i18n = inject(I18nService);

  readonly playerCount = signal(2);
  readonly playerNames = signal(['Player 1', 'Player 2', 'Player 3', 'Player 4']);
  readonly playerIds = signal<Array<string | null>>([null, null, null, null]);
  readonly scores = signal<CastleComboPlayerScore[]>(
    Array.from({ length: 4 }, () => emptyCastleComboScore()),
  );
  readonly savedPlayers = signal<SavedPlayer[]>([]);
  readonly currentPlayer = signal(0);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  constructor() {
    keepThroughSignIn('/games/castle-combo', {
      playerCount: this.playerCount, playerNames: this.playerNames, scores: this.scores, currentPlayer: this.currentPlayer,
    });
  }

  async ngOnInit(): Promise<void> {
    await this.auth.ready;
    if (!this.auth.user()) return;
    try {
      this.savedPlayers.set(await this.playersService.list());
    } catch {
      this.error.set(this.i18n.translate('Unable to load saved players. Temporary names are still available.'));
    }
  }

  get activeNames(): string[] {
    return this.playerNames().slice(0, this.playerCount());
  }

  get activeScores(): CastleComboPlayerScore[] {
    return this.scores().slice(0, this.playerCount());
  }

  get activeTotals(): number[] {
    return this.activeScores.map(castleComboTotal);
  }

  updatePlayerCount(value: number): void {
    const count = Number(value);
    this.playerCount.set(count);
    if (this.currentPlayer() >= count) this.currentPlayer.set(count - 1);
  }

  updateName(index: number, value: string): void {
    const names = [...this.playerNames()];
    names[index] = value;
    this.playerNames.set(names);
  }

  selectSavedPlayer(index: number, playerId: string): void {
    const ids = [...this.playerIds()];
    ids[index] = playerId || null;
    this.playerIds.set(ids);
    const player = this.savedPlayers().find((saved) => saved.id === playerId);
    this.updateName(index, player?.name ?? `Player ${index + 1}`);
  }

  selectedByAnotherPlayer(index: number, playerId: string): boolean {
    return this.playerIds().some((selectedId, selectedIndex) => selectedIndex !== index && selectedId === playerId);
  }

  updateCardScore(playerIndex: number, cardIndex: number, value: number): void {
    const scores = structuredClone(this.scores());
    scores[playerIndex].cardScores[cardIndex] = this.normalizedScore(value);
    this.scores.set(scores);
  }

  updateKeys(playerIndex: number, value: number): void {
    const scores = structuredClone(this.scores());
    scores[playerIndex].keys = Math.max(0, Math.min(99, this.normalizedScore(value)));
    this.scores.set(scores);
  }

  updateGold(playerIndex: number, value: number): void {
    const scores = structuredClone(this.scores());
    scores[playerIndex].gold = Math.max(0, Math.min(999, this.normalizedScore(value)));
    this.scores.set(scores);
  }

  playerTotal(index: number): number {
    return castleComboTotal(this.scores()[index]);
  }

  cardRow(index: number): number {
    return Math.floor(index / 3) + 1;
  }

  cardColumn(index: number): number {
    return (index % 3) + 1;
  }

  winnerName(): string {
    const winnerIndex = determineCastleComboWinner(this.activeScores);
    return winnerIndex === null ? 'Tie' : this.activeNames[winnerIndex];
  }

  async saveGame(): Promise<void> {
    const names = this.activeNames.map((name) => name.trim());
    const activeIds = this.playerIds().slice(0, this.playerCount());
    const savedIds = activeIds.filter((id): id is string => id !== null);
    if (new Set(savedIds).size !== savedIds.length) {
      this.error.set(this.i18n.translate('Select each saved player only once.'));
      return;
    }
    if (names.some((name) => !name)) {
      this.error.set(this.i18n.translate('Enter every player name before saving.'));
      return;
    }

    this.saving.set(true);
    this.error.set(null);
    try {
      await this.records.saveCastleComboGame({
        gameSlug: 'castle-combo',
        playerNames: names,
        playerIds: activeIds,
        scores: structuredClone(this.activeScores),
        totals: this.activeTotals,
      });
      await this.router.navigateByUrl('/history');
    } catch (error) {
      this.error.set(this.i18n.errorMessage(error, 'Unable to save this game. Please try again.'));
    } finally {
      this.saving.set(false);
    }
  }

  private normalizedScore(value: number): number {
    return Number.isFinite(Number(value)) ? Math.max(-99, Math.min(999, Math.round(Number(value)))) : 0;
  }
}
