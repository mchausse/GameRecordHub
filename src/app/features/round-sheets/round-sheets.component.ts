import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { keepThroughSignIn } from '../../core/drafts/sign-in-draft.service';
import { GameRecordsService } from '../../core/games/game-records.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { SavedPlayer } from '../../core/players/player.models';
import { PlayersService } from '../../core/players/players.service';
import { TableService } from '../../core/players/table.service';
import { ClearOnFocusDirective, ClearOnFocusNumberAccessor } from '../../shared/clear-on-focus.directive';
import { ScorePadComponent } from '../../shared/score-pad/score-pad.component';
import { selectPlayer } from '../../shared/select-player';
import {
  MAX_ROUNDS, ROUND_SHEETS, RoundSheetSlug, SheetRound, isRoundSheetComplete, roundPoints, roundSheetWinner, roundTotals, validRounds,
} from './round-sheets.models';

type EditableRound = { scores: Array<number | null>; ender: number | null };

@Component({
  selector: 'app-round-sheets',
  imports: [FormsModule, ScorePadComponent, TranslatePipe, ClearOnFocusDirective, ClearOnFocusNumberAccessor],
  templateUrl: './round-sheets.component.html',
  styleUrl: './round-sheets.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class RoundSheetsComponent implements OnInit {
  private readonly records = inject(GameRecordsService);
  private readonly playersService = inject(PlayersService);
  private readonly table = inject(TableService);
  private readonly router = inject(Router);
  readonly auth = inject(AuthService);
  readonly i18n = inject(I18nService);
  readonly slug = inject(ActivatedRoute).snapshot.data['game'] as RoundSheetSlug;
  readonly definition = ROUND_SHEETS[this.slug];
  readonly maxRounds = MAX_ROUNDS;
  readonly counts = Array.from(
    { length: this.definition.maxPlayers - this.definition.minPlayers + 1 },
    (_, index) => index + this.definition.minPlayers,
  );
  readonly playerCount = signal(2);
  readonly names = signal(Array.from({ length: this.definition.maxPlayers }, (_, index) => `Player ${index + 1}`));
  readonly playerIds = signal<Array<string | null>>(Array(this.definition.maxPlayers).fill(null));
  readonly rounds = signal<EditableRound[]>(Array.from({ length: this.definition.startingRounds }, () => this.emptyRound()));
  readonly savedPlayers = signal<SavedPlayer[]>([]);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  constructor() {
    const restored = keepThroughSignIn(`/games/${this.slug}`, {
      playerCount: this.playerCount, names: this.names, rounds: this.rounds,
    });
    if (!restored) this.table.seat(this, this.definition.minPlayers, this.definition.maxPlayers, (count) => this.updateCount(count));
  }

  async ngOnInit(): Promise<void> {
    await this.auth.ready;
    if (!this.auth.user()) return;
    try {
      this.savedPlayers.set(await this.playersService.list());
    } catch (error) {
      console.error('Unable to load saved players.', error);
      this.error.set(this.i18n.translate('Unable to load saved players. Temporary names are still available.'));
    }
  }

  get activeNames(): string[] { return this.names().slice(0, this.playerCount()); }

  /** The rounds of the players at the table, or null while a score is missing. */
  private get enteredRounds(): SheetRound[] | null {
    const rounds: SheetRound[] = [];
    for (const { scores, ender } of this.rounds()) {
      const active = scores.slice(0, this.playerCount()).filter((score): score is number => score !== null);
      if (active.length !== this.playerCount()) return null;
      rounds.push({ scores: active, ender: ender !== null && ender < this.playerCount() ? ender : null });
    }
    return rounds;
  }

  get validRounds(): SheetRound[] | null {
    const rounds = this.enteredRounds;
    return rounds && validRounds(this.slug, rounds, this.playerCount()) ? rounds : null;
  }

  get totals(): Array<number | null> {
    const rounds = this.enteredRounds;
    return rounds ? roundTotals(this.slug, rounds) : this.activeNames.map(() => null);
  }

  get canSave(): boolean {
    const rounds = this.validRounds;
    return !!rounds && isRoundSheetComplete(this.slug, roundTotals(this.slug, rounds));
  }

  get highlighted(): number[] {
    const totals = this.totals.filter((total): total is number => total !== null);
    if (!totals.some((total) => total !== 0)) return [];
    const best = this.definition.lowestWins ? Math.min(...totals) : Math.max(...totals);
    return totals.flatMap((total, index) => total === best ? [index] : []);
  }

  /** What the player who ended the round scores instead, when their points double. */
  doubled(round: number, player: number): number | null {
    const entered = this.enteredRounds?.[round];
    if (!entered) return null;
    const points = roundPoints(this.slug, entered, player);
    return points === entered.scores[player] ? null : points;
  }

  updateCount(value: number): void {
    const count = Number(value);
    if (!this.counts.includes(count)) throw new Error('Invalid player count.');
    this.playerCount.set(count);
    this.rounds.update((rounds) => rounds.map((round) =>
      round.ender !== null && round.ender >= count ? { ...round, ender: null } : round));
  }

  updateName(index: number, name: string): void {
    this.names.update((names) => names.map((value, i) => i === index ? name : value));
  }

  selectSavedPlayer(index: number, playerId: string): void {
    selectPlayer(this, this.names, index, playerId);
  }

  updateScore(round: number, player: number, value: number | null): void {
    this.rounds.update((rounds) => rounds.map((entry, index) => index === round
      ? { ...entry, scores: entry.scores.map((score, i) => i === player ? value : score) } : entry));
  }

  updateEnder(round: number, ender: number | null): void {
    this.rounds.update((rounds) => rounds.map((entry, index) => index === round ? { ...entry, ender } : entry));
  }

  addRound(): void {
    if (this.rounds().length < MAX_ROUNDS) this.rounds.update((rounds) => [...rounds, this.emptyRound()]);
  }

  removeRound(): void {
    if (this.rounds().length > 1) this.rounds.update((rounds) => rounds.slice(0, -1));
  }

  result(): string {
    const entered = this.enteredRounds;
    if (entered && this.definition.lowestWins && entered.some(({ ender }) => ender === null)) {
      return this.i18n.translate('Choose who ended each round.');
    }
    const rounds = this.validRounds;
    if (!rounds) return this.i18n.translate('Correct the invalid score fields.');
    const totals = roundTotals(this.slug, rounds);
    if (!isRoundSheetComplete(this.slug, totals)) {
      return this.definition.lowestWins
        ? this.i18n.translate('{{count}} points needed to finish', { count: this.definition.target })
        : this.i18n.translate('Enter the points of each round.');
    }
    const winner = roundSheetWinner(this.slug, totals);
    return winner === null ? this.i18n.translate('Match tied') : this.i18n.translate('{{name}} wins', { name: this.activeNames[winner] });
  }

  async saveGame(): Promise<void> {
    const rounds = this.validRounds;
    const names = this.activeNames.map((name) => name.trim());
    const playerIds = this.playerIds().slice(0, this.playerCount());
    const savedIds = playerIds.filter((id): id is string => id !== null);
    if (!rounds || !this.canSave) {
      this.error.set(this.result());
      return;
    }
    if (names.some((name) => !name || name.length > 50)) {
      this.error.set(this.i18n.translate('Enter every player name before saving.'));
      return;
    }
    if (new Set(savedIds).size !== savedIds.length) {
      this.error.set(this.i18n.translate('Select each saved player only once.'));
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    try {
      await this.records.saveRoundSheetGame({ gameSlug: this.slug, playerNames: names, playerIds, roundScores: rounds });
      await this.router.navigateByUrl('/history');
    } catch (error) {
      this.error.set(this.i18n.errorMessage(error, 'Unable to save this game. Please try again.'));
    } finally {
      this.saving.set(false);
    }
  }

  private emptyRound(): EditableRound {
    return { scores: Array(this.definition.maxPlayers).fill(0), ender: null };
  }
}
