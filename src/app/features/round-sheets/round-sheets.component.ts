import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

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
import { loadSavedPlayers, playersIssue } from '../../shared/sheet-players';
import {
  ROUND_SHEETS, RoundSheetSlug, SheetRound, TrickEntry, compareRoundSheets, completedPhases, consistentRound, dealRound, isRoundSheetComplete, maxRounds, roundPoints,
  roundSheetLeaders, roundSheetWinner, roundTotals, trickRound, validRounds, validTricks,
} from './round-sheets.models';

type EditableEntry = Record<keyof TrickEntry, number | null>;
type EditableRound = { scores: Array<number | null>; ender: number | null; entries?: EditableEntry[]; phases?: number[]; deal?: Array<number | null> };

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
  /** The round that shows its bids and tricks, or how its deal went. */
  readonly openRound = signal(0);
  readonly savedPlayers = signal<SavedPlayer[]>([]);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  /** The players who gave up. */
  readonly forfeits: SheetForfeits = new SheetForfeits({
    slug: this.slug, names: () => this.activeNames, playerIds: this.playerIds, totals: () => this.totals,
    issue: () => this.issue(),
    compare: (a, b) => compareRoundSheets(this.slug, this.totals.map((total) => total ?? 0), this.phases, a, b),
    round: () => this.nextRound(),
    saved: () => this.sheet.finish(), saving: this.saving, error: this.error,
  });

  private readonly sheet = keepSheet(this.slug, {
    seats: { count: this.playerCount, names: this.names, playerIds: this.playerIds, savedPlayers: this.savedPlayers },
    setup: { openRound: this.openRound },
    scores: { rounds: this.rounds, forfeits: this.forfeits.list },
  });

  constructor() {
    if (this.sheet.source === 'new') this.table.seat(this, this.definition.minPlayers, this.definition.maxPlayers, (count) => this.updateCount(count));
  }

  async ngOnInit(): Promise<void> {
    await loadSavedPlayers(this, this.playersService);
  }

  get maxRounds(): number { return maxRounds(this.slug, this.playerCount()); }

  /** Whether scores are worked out from other entries, which only show for one round at a time. */
  get worksOutScores(): boolean { return !!this.definition.bidding || !!this.definition.deal; }

  get activeNames(): string[] { return this.names().slice(0, this.playerCount()); }

  /** The seats that play a round: everyone at the table who had not given up by then. */
  seatsIn(round: number): number[] {
    return this.activeNames.flatMap((_, seat) => this.forfeits.leftBy(seat, round) ? [] : [seat]);
  }

  /** The rounds of the players who took part in each of them, or null while a score is missing. */
  private get enteredRounds(): SheetRound[] | null {
    const rounds = this.rounds().map((_, index) => this.enteredRound(index));
    return rounds.every((round) => round !== null) ? rounds : null;
  }

  private enteredRound(round: number): SheetRound | null {
    if (this.worksOutScores) return this.playedRound(round);
    const { scores, ender, phases } = this.rounds()[round];
    const seats = this.seatsIn(round);
    const active = seats.map((seat) => scores[seat]);
    if (!active.every((score): score is number => score !== null)) return null;
    return {
      scores: active, ender: ender !== null && seats.includes(ender) ? seats.indexOf(ender) : null,
      ...(phases ? { phases: seats.map((seat) => phases[seat]) } : {}),
    };
  }

  /** The first round without a result. Someone who gives up now does not play it. */
  private nextRound(): number {
    const text = (round: EditableRound) => JSON.stringify(round, (_, value: unknown) => value ?? 0);
    const empty = text(this.emptyRound());
    const last = this.rounds().reduce((latest, round, index) => text(round) === empty ? latest : index, -1);
    const round = last < 0 ? null : this.enteredRound(last);
    const played = !!round && consistentRound(this.slug, round.scores) && (!this.definition.ender || round.ender !== null);
    return played ? last + 1 : Math.max(0, last);
  }

  /** The bids and tricks of a round, or null while one is missing. */
  private roundEntries(round: number): TrickEntry[] | null {
    const entries = this.seatsIn(round).map((seat) => this.rounds()[round].entries![seat]);
    return entries.every((entry): entry is TrickEntry => Object.values(entry).every((value) => value !== null)) ? entries : null;
  }

  /** A round with the points worked out from its entries, or null until they are possible. */
  playedRound(round: number): SheetRound | null {
    const { bidding, deal: dealRules } = this.definition;
    if (dealRules) {
      const deal = this.visibleDeal(round);
      const count = this.seatsIn(round).length;
      return deal && dealRules.valid(deal, count) ? dealRound(dealRules, deal, count) : null;
    }
    const entries = this.roundEntries(round);
    return bidding && entries && validTricks(bidding, entries, round + 1) ? trickRound(bidding, entries, round + 1) : null;
  }

  /** What a round is worth to a player, for the games that work it out. */
  playedScore(round: number, seat: number): number | null {
    return this.playedRound(round)?.scores[this.seatsIn(round).indexOf(seat)] ?? null;
  }

  /** The fields of a deal in use, with the values their list or number can take. */
  dealFields(round: number) {
    const deal = this.rounds()[round].deal!.map((value) => value ?? 0);
    return this.definition.deal!.fields.map((field, index) => ({ ...field, index }))
      .filter(({ visible }) => visible?.(deal, this.seatsIn(round).length) ?? true);
  }

  /** Hidden fields keep what was entered, but do not count. */
  private visibleDeal(round: number): number[] | null {
    const deal = this.rounds()[round].deal!;
    const shown = this.dealFields(round).map(({ index }) => index);
    // Players are numbered among those who play the round, and nobody stands in for the others.
    const seats = this.seatsIn(round);
    const values = deal.map((value, index) => !shown.includes(index) ? 0
      : this.definition.deal!.fields[index].nobody && value !== null ? seats.indexOf(value - 1) + 1 : value);
    return values.every((value): value is number => value !== null) ? values : null;
  }

  tricksIn(round: number): number { return this.definition.bidding!.tricks(round + 1, this.seatsIn(round).length); }

  /** Whether a bid, trick count or bonus is possible on its own. */
  invalidEntry(round: number, key: keyof TrickEntry, value: number | null): boolean {
    const { minBonus, maxBonus } = this.definition.bidding!;
    if (value === null) return false;
    return !Number.isInteger(value) || (key === 'bonus' ? value < minBonus || value > maxBonus || value % 10 !== 0
      : value < 0 || value > this.tricksIn(round));
  }

  get validRounds(): SheetRound[] | null {
    const rounds = this.enteredRounds;
    return rounds && validRounds(this.slug, rounds, this.playerCount(), (round) => this.seatsIn(round).length) ? rounds : null;
  }

  get totals(): Array<number | null> {
    // These games keep a running total: rounds still being entered do not count yet.
    const rounds = this.rounds().map((_, index) => this.enteredRound(index));
    if (this.worksOutScores ? rounds.every((round) => round === null) : rounds.includes(null)) return this.activeNames.map(() => null);
    return this.activeNames.map((_, seat) => rounds.reduce((sum, round, index) => {
      const player = this.seatsIn(index).indexOf(seat);
      return round && player >= 0 ? sum + roundPoints(this.slug, round, player) : sum;
    }, 0));
  }

  /** The phases each player completed, or undefined in the games without any. */
  private get phases(): number[] | undefined {
    return this.definition.phases ? this.activeNames.map((_, player) => this.phasesBefore(this.rounds().length, player)) : undefined;
  }

  get canSave(): boolean {
    const rounds = this.validRounds;
    return !!rounds && isRoundSheetComplete(this.slug, roundTotals(this.slug, rounds), rounds.length, completedPhases(this.slug, rounds));
  }

  get highlighted(): number[] {
    const totals = this.totals.filter((total): total is number => total !== null);
    const { phases } = this;
    if (!totals.length || ![...totals, ...phases ?? []].some((value) => value !== 0)) return [];
    return roundSheetLeaders(this.slug, totals, phases);
  }

  /** The phases a player completed before a round. */
  phasesBefore(round: number, player: number): number {
    return this.rounds().slice(0, round).reduce((sum, { phases }, index) => sum + (this.forfeits.leftBy(player, index) ? 0 : phases?.[player] ?? 0), 0);
  }

  /** What a player scores for the round, when it is not what they entered. */
  adjusted(round: number, player: number): number | null {
    const entered = this.enteredRounds?.[round];
    const index = this.seatsIn(round).indexOf(player);
    if (!entered || index < 0 || !consistentRound(this.slug, entered.scores)) return null;
    const points = roundPoints(this.slug, entered, index);
    return points === entered.scores[index] ? null : points;
  }

  updateCount(value: number): void {
    const count = Number(value);
    if (!this.counts.includes(count)) throw new Error('Invalid player count.');
    this.playerCount.set(count);
    this.rounds.update((rounds) => rounds.slice(0, this.maxRounds).map((round) =>
      ({ ...round, ender: round.ender !== null && round.ender >= count ? null : round.ender, ...(round.deal ? { deal: this.seatedDeal(round.deal, count) } : {}) })));
    this.openRound.update((round) => Math.min(round, this.rounds().length - 1));
  }

  /** Nobody stands in for the players of a deal who left the table. */
  private seatedDeal(deal: Array<number | null>, count: number): Array<number | null> {
    return deal.map((value, index) => this.definition.deal!.fields[index].nobody && (value ?? 0) > count ? 0 : value);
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

  updatePhase(round: number, player: number, completed: boolean): void {
    this.rounds.update((rounds) => rounds.map((entry, index) => index === round
      ? { ...entry, phases: entry.phases?.map((phase, i) => i === player ? Number(completed) : phase) } : entry));
  }

  updateDeal(round: number, field: number, value: number | null): void {
    this.rounds.update((rounds) => rounds.map((entry, index) => index === round
      ? { ...entry, deal: entry.deal?.map((old, i) => i === field ? value : old) } : entry));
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
    const issue = this.issue();
    if (issue !== null) return issue;
    const winner = roundSheetWinner(this.slug, this.totals.map((total) => total ?? 0), this.phases);
    return winner === null ? this.i18n.translate('Match tied') : this.i18n.translate('{{name}} wins', { name: this.activeNames[winner] });
  }

  /** Why the game is not over for the players still in it, or null when it is. */
  private issue(): string | null {
    const entered = this.enteredRounds;
    if (entered && this.definition.ender && entered.some(({ ender }) => ender === null)) {
      return this.i18n.translate('Choose who ended each round.');
    }
    const rounds = this.validRounds;
    if (!rounds) return this.definition.bidding ? this.trickIssue() : this.definition.deal ? this.dealIssue() : this.entryIssue(entered);
    const { standing } = this.forfeits;
    const totals = standing.map((seat) => this.totals[seat] ?? 0);
    const phases = this.phases && standing.map((seat) => this.phases![seat]);
    // The number of rounds with bids comes from everyone who started the game.
    if (this.definition.bidding ? rounds.length !== this.maxRounds : !isRoundSheetComplete(this.slug, totals, rounds.length, phases)) {
      if (phases) return this.i18n.translate('The game ends when a player completes phase {{count}}.', { count: this.definition.phases! });
      if (this.definition.bidding) return this.i18n.translate('Round {{number}} of {{count}} played', { number: rounds.length, count: this.maxRounds });
      if (totals.some((total) => total >= this.definition.target)) return this.i18n.translate('Play another round to break the tie.');
      return this.definition.target > 1
        ? this.i18n.translate('{{count}} points needed to finish', { count: this.definition.target })
        : this.i18n.translate('Enter the points of each round.');
    }
    return null;
  }

  async saveGame(): Promise<void> {
    if (this.saving()) return;
    if (this.forfeits.any) return this.forfeits.save();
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
      this.sheet.finish();
      await this.router.navigateByUrl('/history');
    } catch (error) {
      this.error.set(this.i18n.errorMessage(error, 'Unable to save this game. Please try again.'));
    } finally {
      this.saving.set(false);
    }
  }

  /** What is wrong with the first deal that cannot be scored. */
  private dealIssue(): string {
    const round = this.rounds().findIndex((_, index) => !this.playedRound(index));
    return round >= 0 && !this.rounds()[round].deal![0]
      ? this.i18n.translate('Choose the taker of round {{number}}.', { number: round + 1 }) : this.i18n.translate('Correct the invalid score fields.');
  }

  /** What is wrong with the entries of rounds that players score themselves. */
  private entryIssue(rounds: SheetRound[] | null): string {
    const { roundSum, minScore, maxScore } = this.definition;
    const round = rounds?.findIndex(({ scores }) => !consistentRound(this.slug, scores)) ?? -1;
    if (!rounds || round < 0 || rounds.some(({ scores }) => scores.some((score) => !Number.isInteger(score) || score < minScore || score > maxScore))) {
      return this.i18n.translate('Correct the invalid score fields.');
    }
    return roundSum === undefined
      ? this.i18n.translate('One player must have the fewest points left in round {{number}}.', { number: round + 1 })
      : this.i18n.translate('The points of round {{number}} must add up to {{count}}.', { number: round + 1, count: roundSum });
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
      ...(this.definition.phases ? { phases: Array(this.definition.maxPlayers).fill(0) } : {}),
      ...(this.definition.deal ? { deal: this.definition.deal.fields.map(() => 0) } : {}),
    };
  }
}
