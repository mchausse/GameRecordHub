import { Component, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { keepThroughSignIn } from '../../core/drafts/sign-in-draft.service';
import { GameRecordsService } from '../../core/games/game-records.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { SavedPlayer } from '../../core/players/player.models';
import { PlayersService } from '../../core/players/players.service';
import { ClearOnFocusDirective, ClearOnFocusNumberAccessor } from '../../shared/clear-on-focus.directive';
import { ClankOutcome, SCORE_SHEETS, ScoreSheetScore, ScoreSheetSlug, scoreSheetTotal, scoreSheetWinner, validScoreSheetScore } from './score-sheets.models';

type EditableScore = { values: Array<number | null>; tieBreak: number | null; outcome?: ClankOutcome | null };

@Component({
  selector: 'app-score-sheets',
  imports: [FormsModule, RouterLink, TranslatePipe, ClearOnFocusDirective, ClearOnFocusNumberAccessor],
  templateUrl: './score-sheets.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: '../castle-combo/castle-combo.component.scss',
})
export class ScoreSheetsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly records = inject(GameRecordsService);
  private readonly playersService = inject(PlayersService);
  readonly auth = inject(AuthService);
  readonly i18n = inject(I18nService);
  readonly slug = this.route.snapshot.data['game'] as ScoreSheetSlug;
  readonly definition = SCORE_SHEETS[this.slug];
  readonly counts = Array.from(
    { length: this.definition.maxPlayers - this.definition.minPlayers + 1 },
    (_, index) => index + this.definition.minPlayers,
  );
  readonly playerCount = signal(2);
  readonly names = signal(Array.from({ length: this.definition.maxPlayers }, (_, index) => `Player ${index + 1}`));
  readonly playerIds = signal<Array<string | null>>(Array(this.definition.maxPlayers).fill(null));
  readonly scores = signal<EditableScore[]>(Array.from({ length: this.definition.maxPlayers }, () => ({
    values: this.definition.fields.map(() => 0), tieBreak: 0,
    ...(this.slug === 'clank-catacombs' ? { outcome: null } : {}),
  })));
  readonly savedPlayers = signal<SavedPlayer[]>([]);
  readonly currentPlayer = signal(0);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  constructor() {
    keepThroughSignIn(`/games/${this.slug}`, {
      playerCount: this.playerCount, names: this.names, scores: this.scores, currentPlayer: this.currentPlayer,
    });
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

  get validScores(): ScoreSheetScore[] | null {
    const active = this.scores().slice(0, this.playerCount());
    const result: ScoreSheetScore[] = [];
    for (const score of active) {
      if (score.values.some((value) => value === null) || score.tieBreak === null) return null;
      const values = score.values.filter((value): value is number => value !== null);
      const entry = { values, tieBreak: score.tieBreak, ...(score.outcome ? { outcome: score.outcome } : {}) };
      if (!validScoreSheetScore(this.slug, entry)) return null;
      result.push(entry);
    }
    return result;
  }

  total(index: number): number | null {
    const score = this.scores()[index];
    if (score.tieBreak === null || score.values.some((value) => value === null)) return null;
    const entry = { values: score.values.filter((value): value is number => value !== null), tieBreak: score.tieBreak,
      ...(score.outcome ? { outcome: score.outcome } : {}) };
    return validScoreSheetScore(this.slug, entry) ? scoreSheetTotal(this.slug, entry) : null;
  }

  updateCount(value: number): void {
    const count = Number(value);
    if (!this.counts.includes(count)) throw new Error('Invalid player count.');
    this.playerCount.set(count);
    if (this.currentPlayer() >= count) this.currentPlayer.set(count - 1);
  }

  updateName(index: number, name: string): void {
    this.names.update((names) => names.map((value, i) => i === index ? name : value));
  }

  selectSavedPlayer(index: number, id: string): void {
    this.playerIds.update((ids) => ids.map((value, i) =>
      i === index ? id || null : id && i >= this.playerCount() && value === id ? null : value));
    const player = this.savedPlayers().find((item) => item.id === id);
    this.updateName(index, player?.name ?? `Player ${index + 1}`);
  }

  selectedByAnotherPlayer(index: number, id: string): boolean {
    return this.playerIds().slice(0, this.playerCount()).some((selected, i) => i !== index && selected === id);
  }

  updateValue(player: number, field: number, value: number | null): void {
    this.scores.update((scores) => scores.map((score, index) => {
      if (index !== player) return score;
      const values = [...score.values];
      values[field] = value;
      const tieBreak = this.slug === 'azul' ? values[1]
        : this.slug === 'clank-catacombs' ? (score.outcome === 'escaped' || score.outcome === 'rescued' ? values[0] : 0) : score.tieBreak;
      return { ...score, values, tieBreak };
    }));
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
    const winner = scoreSheetWinner(this.slug, scores);
    return winner === null ? this.i18n.translate('Match tied') : this.i18n.translate('{{name}} wins', { name: this.activeNames[winner] });
  }

  async saveGame(): Promise<void> {
    const scores = this.validScores;
    const names = this.activeNames.map((name) => name.trim());
    const playerIds = this.playerIds().slice(0, this.playerCount());
    const savedIds = playerIds.filter((id): id is string => id !== null);
    if (!scores) {
      this.error.set(this.i18n.translate('Correct the invalid score fields.'));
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
      await this.records.saveScoreSheetGame({ gameSlug: this.slug, playerNames: names, playerIds, scores });
      await this.router.navigateByUrl('/history');
    } catch (error) {
      this.error.set(this.i18n.errorMessage(error, 'Unable to save this game. Please try again.'));
    } finally {
      this.saving.set(false);
    }
  }
}
