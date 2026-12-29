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
import { determineWinner, sumScores, targetScoreFor } from './sea-salt-paper.models';

@Component({
  selector: 'app-sea-salt-paper',
  imports: [FormsModule, ScorePadComponent, TranslatePipe, ClearOnFocusDirective, ClearOnFocusNumberAccessor],
  templateUrl: './sea-salt-paper.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './sea-salt-paper.component.scss',
})
export class SeaSaltPaperComponent implements OnInit {
  private readonly records = inject(GameRecordsService);
  private readonly playersService = inject(PlayersService);
  private readonly table = inject(TableService);
  private readonly router = inject(Router);
  readonly auth = inject(AuthService);
  readonly i18n = inject(I18nService);

  readonly playerNames = signal(['Player 1', 'Player 2', 'Player 3', 'Player 4']);
  readonly playerIds = signal<Array<string | null>>([null, null, null, null]);
  readonly savedPlayers = signal<SavedPlayer[]>([]);
  readonly playerCount = signal(2);
  readonly rounds = signal<number[][]>([[0, 0, 0, 0]]);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  /** The players who gave up. */
  readonly forfeits: SheetForfeits = new SheetForfeits({
    slug: 'sea-salt-paper', names: () => this.activeNames, playerIds: this.playerIds, totals: () => this.activeTotals,
    issue: () => this.forfeits.standing.some((seat) => this.activeTotals[seat] >= this.targetScore) ? null
      : this.i18n.translate('{{count}} points needed to finish', { count: this.targetScore }),
    compare: (a, b) => this.activeTotals[a] - this.activeTotals[b] || this.rounds().at(-1)![a] - this.rounds().at(-1)![b],
    saved: () => this.sheet.finish(), saving: this.saving, error: this.error,
  });

  private readonly sheet = keepSheet('sea-salt-paper', {
    seats: { count: this.playerCount, names: this.playerNames, playerIds: this.playerIds, savedPlayers: this.savedPlayers },
    scores: { rounds: this.rounds, forfeits: this.forfeits.list },
  });

  constructor() {
    if (this.sheet.source === 'new') this.table.seat(this, 2, 4, (count) => this.updatePlayerCount(count));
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

  get targetScore(): number { return targetScoreFor(this.playerCount()); }
  get activeNames(): string[] { return this.playerNames().slice(0, this.playerCount()); }
  get activeTotals(): number[] { return this.activeNames.map((_, index) => sumScores(this.rounds(), index)); }
  get isComplete(): boolean { return this.activeTotals.some((score) => score >= this.targetScore); }
  get winner(): string { return determineWinner(this.activeNames, this.rounds().map((round) => round.slice(0, this.playerCount()))); }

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

  updateScore(roundIndex: number, playerIndex: number, value: number): void {
    const rounds = structuredClone(this.rounds());
    rounds[roundIndex][playerIndex] = Number.isFinite(Number(value)) ? Number(value) : 0;
    this.rounds.set(rounds);
  }

  addRound(): void {
    if (this.rounds().length >= 20) return;
    this.rounds.set([...structuredClone(this.rounds()), [0, 0, 0, 0]]);
  }

  removeRound(): void {
    if (this.rounds().length > 1) this.rounds.set(this.rounds().slice(0, -1));
  }

  async saveGame(): Promise<void> {
    if (this.saving()) return;
    if (this.forfeits.any) return this.forfeits.save();
    const names = this.activeNames.map((name) => name.trim());
    const activePlayerIds = this.playerIds().slice(0, this.playerCount());
    const savedIds = activePlayerIds.filter((id): id is string => id !== null);
    if (new Set(savedIds).size !== savedIds.length) {
      this.error.set(this.i18n.translate('Select each saved player only once.'));
      return;
    }
    if (names.some((name) => !name)) {
      this.error.set(this.i18n.translate('Enter every player name before saving.'));
      return;
    }
    if (!this.isComplete) {
      this.error.set(this.i18n.translate(
        'At least one player must reach {{count}} points.',
        { count: this.targetScore },
      ));
      return;
    }

    this.saving.set(true);
    this.error.set(null);
    try {
      await this.records.saveSeaSaltPaperGame({
        gameSlug: 'sea-salt-paper',
        playerNames: names,
        playerIds: activePlayerIds,
        roundScores: this.rounds().map((round) => round.slice(0, this.playerCount())),
        totals: this.activeTotals,
        targetScore: this.targetScore,
      });
      this.sheet.finish();
      await this.router.navigateByUrl('/history');
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      console.error('Unable to save Sea Salt & Paper game', error);
      this.error.set(
        message.includes('Missing or insufficient permissions')
          ? this.i18n.translate('Unable to save this score sheet. Please refresh and try again.')
          : message.includes('Nested arrays')
            ? this.i18n.translate('Unable to save this score format. Please refresh and try again.')
            : this.i18n.translate('Unable to save this game. Please try again.'),
      );
    } finally {
      this.saving.set(false);
    }
  }
}
