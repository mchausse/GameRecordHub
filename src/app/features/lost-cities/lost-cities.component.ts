import { Component, OnInit, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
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
import { ScorePadComponent } from '../../shared/score-pad/score-pad.component';
import { SheetForfeits } from '../../shared/sheet-forfeits';
import {
  CARD_VALUES,
  ExpeditionId,
  LostCitiesExpeditionCount,
  LostCitiesRound,
  emptyRound,
  expeditionsForCount,
  scoreExpedition,
} from './lost-cities.models';

@Component({
  selector: 'app-lost-cities',
  imports: [FormsModule, ScorePadComponent, TranslatePipe],
  templateUrl: './lost-cities.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './lost-cities.component.scss',
})
export class LostCitiesComponent implements OnInit {
  private readonly records = inject(GameRecordsService);
  private readonly playersService = inject(PlayersService);
  private readonly table = inject(TableService);
  private readonly router = inject(Router);
  readonly auth = inject(AuthService);
  readonly i18n = inject(I18nService);

  readonly expeditionCount = signal<LostCitiesExpeditionCount>(5);
  readonly expeditions = computed(() => expeditionsForCount(this.expeditionCount()));
  readonly cardValues = CARD_VALUES;
  readonly players = ['player1', 'player2'] as const;
  readonly rounds = signal<LostCitiesRound[]>([emptyRound(), emptyRound(), emptyRound()]);
  readonly currentRound = signal(0);
  readonly playerNames = signal(['Player 1', 'Player 2']);
  readonly playerIds = signal<Array<string | null>>([null, null]);
  readonly totals = computed(() => this.players.map((player) => this.matchTotal(player)));
  readonly savedPlayers = signal<SavedPlayer[]>([]);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  /** The players who gave up. */
  readonly forfeits: SheetForfeits = new SheetForfeits({
    slug: 'lost-cities', names: () => this.playerNames(), playerIds: this.playerIds, totals: () => this.totals(),
    issue: () => null,
    compare: (a, b) => this.totals()[a] - this.totals()[b],
    saved: () => this.sheet.finish(), saving: this.saving, error: this.error,
  });

  private readonly sheet = keepSheet('lost-cities', {
    seats: { count: Object.assign(() => 2, { set: () => {} }), names: this.playerNames, playerIds: this.playerIds, savedPlayers: this.savedPlayers },
    setup: { expeditionCount: this.expeditionCount, currentRound: this.currentRound },
    scores: { rounds: this.rounds, forfeits: this.forfeits.list },
  });

  constructor() {
    if (this.sheet.source === 'new') this.table.seat(this, 2, 2);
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

  updateName(index: number, name: string): void {
    this.playerNames.update((names) => names.map((value, seat) => seat === index ? name : value));
  }

  selectSavedPlayer(index: number, playerId: string): void {
    this.playerIds.update((ids) => ids.map((id, seat) => seat === index ? playerId || null : id));
    this.updateName(index, this.savedPlayers().find((saved) => saved.id === playerId)?.name ?? `Player ${index + 1}`);
  }

  score(player: 'player1' | 'player2', expedition: ExpeditionId): number {
    return scoreExpedition(this.rounds()[this.currentRound()][player][expedition]);
  }

  roundTotal(player: 'player1' | 'player2', roundIndex = this.currentRound()): number {
    return this.expeditions().reduce(
      (sum, expedition) => sum + scoreExpedition(this.rounds()[roundIndex][player][expedition.id]),
      0,
    );
  }

  matchTotal(player: 'player1' | 'player2'): number {
    return [0, 1, 2].reduce((sum, index) => sum + this.roundTotal(player, index), 0);
  }

  hasValue(player: 'player1' | 'player2', expedition: ExpeditionId, value: number): boolean {
    return this.rounds()[this.currentRound()][player][expedition].values.includes(value);
  }

  toggleValue(player: 'player1' | 'player2', expedition: ExpeditionId, value: number): void {
    const rounds = structuredClone(this.rounds());
    const values = rounds[this.currentRound()][player][expedition].values;
    const index = values.indexOf(value);
    if (index >= 0) values.splice(index, 1);
    else values.push(value);
    values.sort((a, b) => a - b);
    this.rounds.set(rounds);
  }

  investments(player: 'player1' | 'player2', expedition: ExpeditionId): number {
    return this.rounds()[this.currentRound()][player][expedition].investments;
  }

  setInvestments(player: 'player1' | 'player2', expedition: ExpeditionId, value: number): void {
    const rounds = structuredClone(this.rounds());
    rounds[this.currentRound()][player][expedition].investments = Math.max(0, Math.min(3, value));
    this.rounds.set(rounds);
  }

  selectRound(index: number): void {
    this.currentRound.set(index);
  }

  selectExpeditionCount(count: LostCitiesExpeditionCount): void {
    this.expeditionCount.set(count);
  }

  async saveGame(): Promise<void> {
    if (this.saving()) return;
    if (this.forfeits.any) return this.forfeits.save();
    const names = this.playerNames().map((name) => name.trim());
    const savedIds = this.playerIds().filter((id): id is string => id !== null);
    if (new Set(savedIds).size !== savedIds.length) {
      this.error.set(this.i18n.translate('Select each saved player only once.'));
      return;
    }
    if (names.some((name) => !name)) {
      this.error.set(this.i18n.translate('Enter both player names before saving.'));
      return;
    }

    this.saving.set(true);
    this.error.set(null);
    try {
      await this.records.saveLostCitiesGame({
        gameSlug: 'lost-cities',
        expeditionCount: this.expeditionCount(),
        rounds: structuredClone(this.rounds()),
        playerNames: [names[0], names[1]],
        playerIds: [this.playerIds()[0], this.playerIds()[1]],
        roundScores: [
          { player1: this.roundTotal('player1', 0), player2: this.roundTotal('player2', 0) },
          { player1: this.roundTotal('player1', 1), player2: this.roundTotal('player2', 1) },
          { player1: this.roundTotal('player1', 2), player2: this.roundTotal('player2', 2) },
        ],
        totals: { player1: this.matchTotal('player1'), player2: this.matchTotal('player2') },
      });
      this.sheet.finish();
      await this.router.navigateByUrl('/history');
    } catch (error) {
      this.error.set(this.i18n.errorMessage(error, 'Unable to save this game.'));
    } finally {
      this.saving.set(false);
    }
  }
}
