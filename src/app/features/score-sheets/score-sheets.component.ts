import { Component, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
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
  ClankOutcome, SCORE_SHEETS, SUPREMACY, ScoreSheetScore, ScoreSheetSlug, compareScoreSheets, completeScores, scoreSheetIssue, scoreSheetTotal, scoreSheetWinner,
  startingValue, validScoreSheetScore,
} from './score-sheets.models';
import { CalculatorRow } from './sheet-calculators';

type EditableScore = { values: Array<number | null>; tieBreak: number | null; outcome?: ClankOutcome | null; inputs?: Array<number | null> };

@Component({
  selector: 'app-score-sheets',
  imports: [FormsModule, ScorePadComponent, TranslatePipe, ClearOnFocusDirective, ClearOnFocusNumberAccessor],
  templateUrl: './score-sheets.component.html',
  styleUrl: './score-sheets.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class ScoreSheetsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly records = inject(GameRecordsService);
  private readonly playersService = inject(PlayersService);
  private readonly table = inject(TableService);
  readonly auth = inject(AuthService);
  readonly i18n = inject(I18nService);
  readonly slug = this.route.snapshot.data['game'] as ScoreSheetSlug;
  readonly definition = SCORE_SHEETS[this.slug];
  readonly counts = Array.from(
    { length: this.definition.maxPlayers - this.definition.minPlayers + 1 },
    (_, index) => index + this.definition.minPlayers,
  );
  /** The first score sheets clear every value on focus; the others only clear a zero. */
  readonly clearOnlyZero = !['azul', 'clank-catacombs', 'harmonies', 'wingspan'].includes(this.slug);
  readonly playerCount = signal(Math.max(2, this.definition.minPlayers));
  readonly names = signal(Array.from({ length: this.definition.maxPlayers }, (_, index) => `Player ${index + 1}`));
  readonly playerIds = signal<Array<string | null>>(Array(this.definition.maxPlayers).fill(null));
  readonly scores = signal<EditableScore[]>(Array.from({ length: this.definition.maxPlayers }, () => ({
    values: this.definition.fields.map(startingValue),
    tieBreak: this.definition.tieBreak?.(this.definition.fields.map(startingValue)) ?? 0,
    ...(this.slug === 'clank-catacombs' ? { outcome: null } : {}),
    ...(this.definition.calculator ? { inputs: Array(this.definition.calculator.size).fill(0) } : {}),
  })));
  /** Whether the calculator fills in its fields. Optional ones start off, as most players know their points. */
  readonly calculating = signal(!!this.definition.calculator && !this.definition.calculator.optional);
  /** The group of rows in view, for the calculators that show one at a time. */
  readonly tab = signal(0);
  readonly savedPlayers = signal<SavedPlayer[]>([]);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  /** The players who gave up. */
  readonly forfeits: SheetForfeits = new SheetForfeits({
    slug: this.slug, names: () => this.activeNames, playerIds: this.playerIds, totals: () => this.totals,
    issue: () => this.standingIssue(),
    compare: (a, b) => compareScoreSheets(this.slug, this.completed[a]!, this.completed[b]!),
    saved: () => this.sheet.finish(), saving: this.saving, error: this.error,
  });

  private readonly sheet = keepSheet(this.slug, {
    seats: { count: this.playerCount, names: this.names, playerIds: this.playerIds, savedPlayers: this.savedPlayers },
    setup: { calculating: this.calculating, tab: this.tab },
    scores: { scores: this.scores, forfeits: this.forfeits.list },
  });

  constructor() {
    if (this.sheet.source === 'new') this.table.seat(this, this.definition.minPlayers, this.definition.maxPlayers, (count) => this.updateCount(count));
  }

  async ngOnInit(): Promise<void> {
    await loadSavedPlayers(this, this.playersService);
  }

  get activeNames(): string[] { return this.names().slice(0, this.playerCount()); }

  get totals(): Array<number | null> { return this.activeNames.map((_, index) => this.total(index)); }

  get validScores(): ScoreSheetScore[] | null {
    const scores = this.completed;
    return scores.every((score): score is ScoreSheetScore => score !== null) ? scores : null;
  }

  /** The entries of the players at the table with everything the sheet works out, or null while someone's are not valid. */
  get completed(): Array<ScoreSheetScore | null> {
    const active = this.scores().slice(0, this.playerCount());
    // Players are scored together, so an empty entry counts as 0 for the others.
    const entries = active.map(({ values, tieBreak, outcome, inputs }): ScoreSheetScore => ({
      values: values.map((value) => value ?? 0), tieBreak: tieBreak ?? 0, ...(outcome ? { outcome } : {}),
      ...(this.calculating() && inputs ? { inputs: this.visibleInputs(inputs) } : {}),
    }));
    const scores = completeScores(this.slug, entries);
    // Whoever gave up is out of the comparisons between players, such as the most puddings.
    const { any, standing } = this.forfeits;
    if (any && standing.length > 1) completeScores(this.slug, standing.map((seat) => entries[seat])).forEach((score, index) => { scores[standing[index]] = score; });
    return scores.map((score, player) => {
      const { values, tieBreak, inputs } = active[player];
      const calculated = this.calculating() ? this.definition.calculator!.fields : [];
      const complete = tieBreak !== null && values.every((value, field) => value !== null || calculated.includes(field))
        && (!score.inputs || inputs!.every((value, index) => value !== null || !this.inputMaximums.has(index)));
      const allowed = !score.inputs || this.definition.calculator!.valid([score.inputs]);
      return complete && allowed && validScoreSheetScore(this.slug, score) ? score : null;
    });
  }

  /** The choices that shape the calculator, such as the board side. */
  get choices() {
    const inputs = this.choiceInputs;
    return this.calculating() ? this.definition.calculator!.choices.map((choice, index) => ({ ...choice, index, value: inputs[index] }))
      .filter(({ visible }) => visible?.(inputs) ?? true) : [];
  }

  /** The rows of the calculator that stand in for a field, or null when its points are typed in. */
  calculatorRows(field: number): CalculatorRow[] | null {
    const { calculator } = this.definition;
    const group = this.calculating() ? calculator!.fields.indexOf(field) : -1;
    return group < 0 ? null : calculator!.tabs && group !== this.tab() ? [] : calculator!.groups(this.choiceInputs)[group];
  }

  private get choiceInputs(): number[] { return (this.scores()[0].inputs ?? []).map((value) => value ?? 0); }

  /** The highest value of each input in use with the current choices. */
  private get inputMaximums(): Map<number, number> {
    return new Map(this.definition.calculator!.groups(this.choiceInputs).flat().map(({ index, max }) => [index, max]));
  }

  /** Inputs that the choices hide keep what was typed, but do not count. */
  private visibleInputs(inputs: ReadonlyArray<number | null>): number[] {
    const shown = this.inputMaximums;
    this.choices.forEach(({ index }) => shown.set(index, 0));
    return inputs.map((value, index) => shown.has(index) ? value ?? 0 : 0);
  }

  private standingIssue(): string | null {
    const { completed } = this;
    const scores = this.forfeits.standing.map((seat) => completed[seat]);
    if (!scores.every((score): score is ScoreSheetScore => score !== null)) return this.i18n.translate('Correct the invalid score fields.');
    const issue = scoreSheetIssue(this.slug, scores);
    return issue && this.i18n.translate(issue.key, { count: issue.count });
  }

  get canSave(): boolean {
    const scores = this.validScores;
    return !!scores && !scoreSheetIssue(this.slug, scores);
  }

  /** The highest total does not always win Zenith or 7 Wonders Duel, so their winner is highlighted instead. */
  get highlighted(): number[] | null {
    const scores = this.validScores;
    const supremacy = this.definition.supremacy && scores?.some(({ tieBreak }) => tieBreak >= SUPREMACY);
    if (!this.definition.suddenVictory && !supremacy) return null;
    const winner = scores && !scoreSheetIssue(this.slug, scores) ? scoreSheetWinner(this.slug, scores) : null;
    return winner === null ? [] : [winner];
  }

  total(index: number): number | null {
    const score = this.completed[index];
    return score && scoreSheetTotal(this.slug, score);
  }

  updateCalculating(calculating: boolean): void {
    this.calculating.set(calculating);
  }

  updateChoice(index: number, value: number): void {
    this.scores().forEach((_, player) => this.updateInput(player, index, value));
  }

  updateInput(player: number, input: number, value: number | null): void {
    this.scores.update((scores) => scores.map((score, index) => index === player
      ? { ...score, inputs: score.inputs?.map((entry, i) => i === input ? value : entry) } : score));
  }

  updateCount(value: number): void {
    const count = Number(value);
    if (!this.counts.includes(count)) throw new Error('Invalid player count.');
    this.playerCount.set(count);
  }

  updateName(index: number, name: string): void {
    this.names.update((names) => names.map((value, i) => i === index ? name : value));
  }

  selectSavedPlayer(index: number, playerId: string): void {
    selectPlayer(this, this.names, index, playerId);
  }

  /** In Clank!, getting out with an artifact means having artifact points. */
  minimum(player: number, field: number): number {
    const outcome = this.scores()[player].outcome;
    return field === 0 && (outcome === 'escaped' || outcome === 'rescued') ? 1 : this.definition.fields[field].min ?? 0;
  }

  updateValue(player: number, field: number, value: number | null): void {
    this.scores.update((scores) => scores.map((score, index) => {
      if (index !== player) return score;
      const values = [...score.values];
      values[field] = value;
      const complete = values.filter((entry): entry is number => entry !== null);
      const tieBreak = this.definition.tieBreak
        ? complete.length === values.length ? this.definition.tieBreak(complete) : score.tieBreak
        : this.slug === 'azul' ? values[1]
        : this.slug === 'clank-catacombs' ? (score.outcome === 'escaped' || score.outcome === 'rescued' ? values[0] : 0) : score.tieBreak;
      return { ...score, values, tieBreak };
    }));
  }

  /** Gives a unique card or token to one player, taking it from whoever had it. */
  updateHolder(player: number, field: number, held: boolean): void {
    this.scores().forEach((_, index) => this.updateValue(index, field, held && index === player ? 1 : 0));
  }

  updateOutcome(player: number, outcome: ClankOutcome): void {
    if (!(['escaped', 'rescued', 'lost'] as string[]).includes(outcome)) throw new Error('Invalid outcome.');
    this.scores.update((scores) => scores.map((score, index) => index === player
      ? { ...score, outcome, tieBreak: outcome === 'lost' ? 0 : score.values[0] } : score));
  }

  updateTieBreak(player: number, value: number | null): void {
    this.scores.update((scores) => scores.map((score, index) => index === player ? { ...score, tieBreak: value } : score));
  }

  result(): string {
    const scores = this.validScores;
    if (!scores) return this.i18n.translate('Correct the invalid score fields.');
    if (scores.length === 1) return this.i18n.translate('Solo score');
    const issue = scoreSheetIssue(this.slug, scores);
    if (issue) return this.i18n.translate(issue.key, { count: issue.count });
    const winner = scoreSheetWinner(this.slug, scores);
    return winner === null ? this.i18n.translate('Match tied') : this.i18n.translate('{{name}} wins', { name: this.activeNames[winner] });
  }

  async saveGame(): Promise<void> {
    if (this.saving()) return;
    if (this.forfeits.any) return this.forfeits.save();
    const scores = this.validScores;
    const names = this.activeNames.map((name) => name.trim());
    const playerIds = this.playerIds().slice(0, this.playerCount());
    if (!scores) {
      this.error.set(this.i18n.translate('Correct the invalid score fields.'));
      return;
    }
    if (!this.canSave) {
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
      await this.records.saveScoreSheetGame({ gameSlug: this.slug, playerNames: names, playerIds, scores });
      this.sheet.finish();
      await this.router.navigateByUrl('/history');
    } catch (error) {
      this.error.set(this.i18n.errorMessage(error, 'Unable to save this game. Please try again.'));
    } finally {
      this.saving.set(false);
    }
  }
}
