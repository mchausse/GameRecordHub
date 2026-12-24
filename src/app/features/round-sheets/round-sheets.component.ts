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
import { loadSavedPlayers, playersIssue } from '../../shared/sheet-players';
import {
  MAX_ROUNDS, ROUND_SHEETS, RoundSheetSlug, SheetRound, TrickEntry, isRoundSheetComplete, roundPoints, roundSheetWinner, roundTotals, trickRound,
  validRounds, validTricks,
} from './round-sheets.models';

type EditableEntry = Record<keyof TrickEntry, number | null>;
type EditableRound = { scores: Array<number | null>; ender: number | null; entries?: EditableEntry[] };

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
  /** What players enter in each round of a trick-taking game. */
  readonly entryRows: ReadonlyArray<{ key: keyof TrickEntry; label: string }> = [
    { key: 'bid', label: 'Bid' }, { key: 'tricks', label: 'Tricks won' },
    ...(this.definition.bidding?.maxBonus ? [{ key: 'bonus' as const, label: 'Bonus points' }] : []),
  ];
  readonly counts = Array.from(
    { length: this.definition.maxPlayers - this.definition.minPlayers + 1 },
    (_, index) => index + this.definition.minPlayers,
  );
  readonly playerCount = signal(Math.max(2, this.definition.minPlayers));
  readonly names = signal(Array.from({ length: this.definition.maxPlayers }, (_, index) => `Player ${index + 1}`));
  readonly playerIds = signal<Array<string | null>>(Array(this.definition.maxPlayers).fill(null));
  readonly rounds = signal<EditableRound[]>(Array.from({ length: this.definition.startingRounds }, () => this.emptyRound()));
  /** The round of a trick-taking game that shows its bids and tricks. */
  readonly openRound = signal(0);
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
    await loadSavedPlayers(this, this.playersService);
  }

  get maxRounds(): number { return this.definition.bidding?.rounds(this.playerCount()) ?? MAX_ROUNDS; }

  get activeNames(): string[] { return this.names().slice(0, this.playerCount()); }

  /** The rounds of the players at the table, or null while a score is missing. */
  private get enteredRounds(): SheetRound[] | null {
    const rounds: SheetRound[] = [];
    if (this.definition.bidding) {
      const played = this.rounds().map((_, index) => this.playedRound(index));
      return played.every((round) => round !== null) ? played : null;
    }
    for (const { scores, ender } of this.rounds()) {
      const active = scores.slice(0, this.playerCount()).filter((score): score is number => score !== null);
      if (active.length !== this.playerCount()) return null;
      rounds.push({ scores: active, ender: ender !== null && ender < this.playerCount() ? ender : null });
    }
    return rounds;
  }

  /** The bids and tricks of a round, or null while one is missing. */
  private roundEntries(round: number): TrickEntry[] | null {
    const entries = this.rounds()[round].entries!.slice(0, this.playerCount());
    return entries.every((entry): entry is TrickEntry => Object.values(entry).every((value) => value !== null)) ? entries : null;
  }

  /** A round of a trick-taking game with its points, or null until its bids and tricks are possible. */
  playedRound(round: number): SheetRound | null {
    const { bidding } = this.definition;
    const entries = this.roundEntries(round);
    return bidding && entries && validTricks(bidding, entries, round + 1) ? trickRound(bidding, entries, round + 1) : null;
  }

  tricksIn(round: number): number { return this.definition.bidding!.tricks(round + 1, this.playerCount()); }

  /** Whether a bid, trick count or bonus is possible on its own. */
  invalidEntry(round: number, key: keyof TrickEntry, value: number | null): boolean {
    const { minBonus, maxBonus } = this.definition.bidding!;
    if (value === null) return false;
    return !Number.isInteger(value) || (key === 'bonus' ? value < minBonus || value > maxBonus || value % 10 !== 0
      : value < 0 || value > this.tricksIn(round));
  }

  get validRounds(): SheetRound[] | null {
    const rounds = this.enteredRounds;
    return rounds && validRounds(this.slug, rounds, this.playerCount()) ? rounds : null;
  }

  get totals(): Array<number | null> {
    // Trick-taking games keep a running total: rounds still being entered do not count yet.
    const rounds = this.definition.bidding
      ? this.rounds().map((_, index) => this.playedRound(index)).filter((round) => round !== null) : this.enteredRounds;
    return rounds?.length ? roundTotals(this.slug, rounds) : this.activeNames.map(() => null);
  }

  get canSave(): boolean {
    const rounds = this.validRounds;
    return !!rounds && isRoundSheetComplete(this.slug, roundTotals(this.slug, rounds), rounds.length);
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
    this.rounds.update((rounds) => rounds.slice(0, this.maxRounds).map((round) =>
      round.ender !== null && round.ender >= count ? { ...round, ender: null } : round));
    this.openRound.update((round) => Math.min(round, this.rounds().length - 1));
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

  updateEntry(round: number, player: number, key: keyof TrickEntry, value: number | null): void {
    this.rounds.update((rounds) => rounds.map((entry, index) => index === round
      ? { ...entry, entries: entry.entries?.map((played, i) => i === player ? { ...played, [key]: value } : played) } : entry));
  }

  updateEnder(round: number, ender: number | null): void {
    this.rounds.update((rounds) => rounds.map((entry, index) => index === round ? { ...entry, ender } : entry));
  }

  addRound(): void {
    if (this.rounds().length >= this.maxRounds) return;
    this.rounds.update((rounds) => [...rounds, this.emptyRound()]);
    this.openRound.set(this.rounds().length - 1);
  }

  removeRound(): void {
    if (this.rounds().length === 1) return;
    this.rounds.update((rounds) => rounds.slice(0, -1));
    this.openRound.update((round) => Math.min(round, this.rounds().length - 1));
  }

  result(): string {
    const entered = this.enteredRounds;
    if (entered && this.definition.lowestWins && entered.some(({ ender }) => ender === null)) {
      return this.i18n.translate('Choose who ended each round.');
    }
    const rounds = this.validRounds;
    if (!rounds) return this.definition.bidding ? this.trickIssue() : this.i18n.translate('Correct the invalid score fields.');
    const totals = roundTotals(this.slug, rounds);
    if (!isRoundSheetComplete(this.slug, totals, rounds.length)) {
      if (this.definition.bidding) return this.i18n.translate('Round {{number}} of {{count}} played', { number: rounds.length, count: this.maxRounds });
      if (totals.some((total) => total >= this.definition.target)) return this.i18n.translate('Play another round to break the tie.');
      return this.definition.target > 1
        ? this.i18n.translate('{{count}} points needed to finish', { count: this.definition.target })
        : this.i18n.translate('Enter the points of each round.');
    }
    const winner = roundSheetWinner(this.slug, totals);
    return winner === null ? this.i18n.translate('Match tied') : this.i18n.translate('{{name}} wins', { name: this.activeNames[winner] });
  }

  async saveGame(): Promise<void> {
    if (this.saving()) return;
    const rounds = this.validRounds;
    const names = this.activeNames.map((name) => name.trim());
    const playerIds = this.playerIds().slice(0, this.playerCount());
    if (!rounds || !this.canSave) {
      this.error.set(this.result());
      return;
    }
    const issue = playersIssue(names, playerIds);
    if (issue) {
      this.error.set(this.i18n.translate(issue));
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

  /** What is wrong with the first round that cannot be scored. */
  private trickIssue(): string {
    const round = this.rounds().findIndex((_, index) => !this.playedRound(index));
    const entries = this.roundEntries(round);
    if (!entries) return this.i18n.translate('Enter the bids and tricks of round {{number}}.', { number: round + 1 });
    if (entries.some((entry) => this.entryRows.some(({ key }) => this.invalidEntry(round, key, entry[key])))) {
      return this.i18n.translate('Correct the invalid score fields.');
    }
    return this.i18n.translate(this.definition.bidding!.lostTricks ? 'Players can win at most {{count}} tricks in round {{number}}.'
      : 'The tricks of round {{number}} must add up to {{count}}.', { number: round + 1, count: this.tricksIn(round) });
  }

  private emptyRound(): EditableRound {
    return {
      scores: Array(this.definition.maxPlayers).fill(0), ender: null,
      ...(this.definition.bidding ? { entries: Array.from({ length: this.definition.maxPlayers }, () => ({ bid: null, tricks: null, bonus: 0 })) } : {}),
    };
  }
}
