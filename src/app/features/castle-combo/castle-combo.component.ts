import { Component, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { keepSheet } from '../../core/drafts/keep-sheet';
import { GameRecordsService } from '../../core/games/game-records.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { SavedPlayer } from '../../core/players/player.models';
import { PlayersService } from '../../core/players/players.service';
import { TableService } from '../../core/players/table.service';
import { ClearOnFocusDirective, ClearOnFocusNumberAccessor } from '../../shared/clear-on-focus.directive';
import { ScorePadComponent } from '../../shared/score-pad/score-pad.component';
import { SheetForfeits } from '../../shared/sheet-forfeits';
import { selectPlayer } from '../../shared/select-player';
import {
  CastleComboPlayerScore,
  castleComboTotal,
  determineCastleComboWinner,
  emptyCastleComboScore,
} from './castle-combo.models';

@Component({
  selector: 'app-castle-combo',
  imports: [FormsModule, ScorePadComponent, TranslatePipe, ClearOnFocusDirective, ClearOnFocusNumberAccessor],
  templateUrl: './castle-combo.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class CastleComboComponent implements OnInit {
  private readonly records = inject(GameRecordsService);
  private readonly playersService = inject(PlayersService);
  private readonly table = inject(TableService);
  private readonly router = inject(Router);
  readonly auth = inject(AuthService);
  readonly i18n = inject(I18nService);

  /** The nine cards of the 3 × 3 castle, row by row. */
  readonly cards = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  readonly playerCount = signal(2);
  readonly playerNames = signal(['Player 1', 'Player 2', 'Player 3', 'Player 4']);
  readonly playerIds = signal<Array<string | null>>([null, null, null, null]);
  readonly scores = signal<CastleComboPlayerScore[]>(
    Array.from({ length: 4 }, () => emptyCastleComboScore()),
  );
  readonly savedPlayers = signal<SavedPlayer[]>([]);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  /** The players who gave up. */
  readonly forfeits: SheetForfeits = new SheetForfeits({
    slug: 'castle-combo', names: () => this.activeNames, playerIds: this.playerIds, totals: () => this.activeTotals,
    issue: () => null,
    compare: (a, b) => this.playerTotal(a) - this.playerTotal(b) || this.scores()[a].gold - this.scores()[b].gold,
    saved: () => this.sheet.finish(), saving: this.saving, error: this.error,
  });

  private readonly sheet = keepSheet('castle-combo', {
    seats: { count: this.playerCount, names: this.playerNames, playerIds: this.playerIds, savedPlayers: this.savedPlayers },
    scores: { scores: this.scores, forfeits: this.forfeits.list },
  });

  constructor() {
    if (this.sheet.source === 'new') this.table.seat(this, 1, 4, (count) => this.updatePlayerCount(count));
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
    this.playerCount.set(Number(value));
  }

  updateName(index: number, value: string): void {
    const names = [...this.playerNames()];
    names[index] = value;
    this.playerNames.set(names);
  }

  selectSavedPlayer(index: number, playerId: string): void {
    selectPlayer(this, this.playerNames, index, playerId);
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
    if (this.saving()) return;
    if (this.forfeits.any) return this.forfeits.save();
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
      this.sheet.finish();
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
