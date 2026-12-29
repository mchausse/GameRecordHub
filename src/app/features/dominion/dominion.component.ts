import { Component, OnInit, effect, inject, signal, ChangeDetectionStrategy } from '@angular/core';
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
import { selectPlayer } from '../../shared/select-player';
import { DominionInput, DominionScore, determineDominionWinner, dominionTotal, emptyDominionScore, isValidDominionScore } from './dominion.models';

@Component({
  selector: 'app-dominion',
  imports: [FormsModule, ScorePadComponent, TranslatePipe],
  templateUrl: './dominion.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class DominionComponent implements OnInit {
  private readonly records = inject(GameRecordsService);
  private readonly playersService = inject(PlayersService);
  private readonly table = inject(TableService);
  private readonly router = inject(Router);
  readonly auth = inject(AuthService);
  readonly i18n = inject(I18nService);
  readonly playerCount = signal(2);
  readonly playerNames = signal(['Player 1', 'Player 2', 'Player 3', 'Player 4']);
  readonly playerIds = signal<Array<string | null>>([null, null, null, null]);
  readonly scores = signal<DominionInput[]>(Array.from({ length: 4 }, emptyDominionScore));
  readonly savedPlayers = signal<SavedPlayer[]>([]);
  readonly badInputs = signal<Set<string>>(new Set());
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly ownerUid = signal<string | null>(null);
  readonly loaded = signal(false);
  readonly accountChanged = signal(false);
  readonly fields: ReadonlyArray<{ key: keyof DominionScore; label: string; min: number; max: number; hint: string }> = [
    { key: 'estates', label: 'Estates', min: 0, max: 999, hint: '1 point each' },
    { key: 'duchies', label: 'Duchies', min: 0, max: 999, hint: '3 points each' },
    { key: 'provinces', label: 'Provinces', min: 0, max: 999, hint: '6 points each' },
    { key: 'curses', label: 'Curses', min: 0, max: 999, hint: '−1 point each' },
    { key: 'gardens', label: 'Gardens', min: 0, max: 999, hint: '1 point per 10 cards each' },
    { key: 'deckSize', label: 'Total cards in deck', min: 0, max: 9999, hint: 'Include all cards, even in hand and discard.' },
    { key: 'adjustment', label: 'Expansion points adjustment', min: -9999, max: 9999, hint: 'Add or subtract points from expansion cards.' },
    { key: 'turns', label: 'Turns played', min: 1, max: 9999, hint: 'Required only for players tied on the highest score.' },
  ];

  /** The players who gave up. */
  readonly forfeits: SheetForfeits = new SheetForfeits({
    slug: 'dominion', names: () => this.activeNames, playerIds: this.playerIds, totals: () => this.activeTotals,
    issue: () => this.sheetIssue(this.forfeits.standing),
    compare: (a, b) => this.playerTotal(a)! - this.playerTotal(b)! || (this.scores()[b].turns ?? 0) - (this.scores()[a].turns ?? 0),
    blocked: () => this.accountMoved(),
    saved: () => this.sheet.finish(), saving: this.saving, error: this.error,
  });

  private readonly sheet = keepSheet('dominion', {
    seats: { count: this.playerCount, names: this.playerNames, playerIds: this.playerIds, savedPlayers: this.savedPlayers },
    scores: { scores: this.scores, forfeits: this.forfeits.list },
  });

  constructor() {
    if (this.sheet.source === 'new') this.table.seat(this, 2, 4, (count) => this.updatePlayerCount(count));
    effect(() => {
      if (this.loaded() && (this.auth.user()?.uid ?? null) !== this.ownerUid()) {
        this.loaded.set(false);
        this.savedPlayers.set([]);
        this.playerNames.update((names) => names.map((name, i) => this.playerIds()[i] ? `Player ${i + 1}` : name));
        this.playerIds.set([null, null, null, null]);
        this.accountChanged.set(true);
        this.error.set(this.i18n.translate('Your account changed. Reload this page.'));
      }
    });
  }

  async ngOnInit(): Promise<void> {
    await this.auth.ready;
    const uid = this.auth.user()?.uid ?? null;
    this.ownerUid.set(uid);
    if (!uid) {
      this.loaded.set(true);
      return;
    }
    try {
      const players = await this.playersService.list();
      if (this.auth.user()?.uid !== uid) {
        this.accountChanged.set(true);
        this.error.set(this.i18n.translate('Your account changed. Reload this page.'));
        return;
      }
      this.savedPlayers.set(players);
    } catch {
      this.error.set(this.i18n.translate('Unable to load saved players. Temporary names are still available.'));
    } finally {
      this.loaded.set(true);
    }
  }

  get activeNames(): string[] { return this.playerNames().slice(0, this.playerCount()); }
  get activeTotals(): Array<number | null> { return this.activeNames.map((_, index) => this.playerTotal(index)); }
  get activeScores(): DominionInput[] { return this.scores().slice(0, this.playerCount()); }

  updatePlayerCount(count: number): void {
    if (![2, 3, 4].includes(count)) throw new Error('Invalid Dominion player count.');
    this.playerCount.set(count);
  }

  updateName(index: number, value: string): void {
    this.playerNames.update((names) => names.map((name, i) => i === index ? value : name));
  }

  selectSavedPlayer(index: number, playerId: string): void {
    selectPlayer(this, this.playerNames, index, playerId);
  }

  updateScore(index: number, field: keyof DominionScore, value: number | null, badInput = false): void {
    this.scores.update((scores) => scores.map((score, i) => i === index ? { ...score, [field]: value } : score));
    this.badInputs.update((previous) => {
      const next = new Set(previous);
      if (badInput) next.add(`${index}:${field}`);
      else next.delete(`${index}:${field}`);
      return next;
    });
  }

  fieldInvalid(index: number, field: typeof this.fields[number]): boolean {
    const value = this.scores()[index][field.key];
    return this.badInputs().has(`${index}:${field.key}`)
      || (value === null ? field.key !== 'turns' : !Number.isSafeInteger(value) || value < field.min || value > field.max);
  }

  deckTooSmall(index: number): boolean {
    const score = this.scores()[index];
    return score.gardens !== null && score.gardens > 0 && score.deckSize !== null
      && score.estates !== null && score.duchies !== null && score.provinces !== null && score.curses !== null
      && score.deckSize < score.estates + score.duchies + score.provinces + score.curses + score.gardens;
  }

  playerScoreValid(index: number): boolean {
    return isValidDominionScore(this.scores()[index]) && !this.fields.some((field) => this.fieldInvalid(index, field));
  }

  playerTotal(index: number): number | null {
    const score = this.scores()[index];
    return isValidDominionScore(score) && this.playerScoreValid(index) ? dominionTotal(score) : null;
  }

  private accountMoved(): boolean {
    if (!this.accountChanged() && (this.auth.user()?.uid ?? null) === this.ownerUid()) return false;
    this.error.set(this.i18n.translate('Your account changed. Reload this page.'));
    return true;
  }

  /** What keeps these players from having a final result, already translated. */
  private sheetIssue(seats: number[]): string | null {
    const scores = seats.map((seat) => this.scores()[seat]);
    if (seats.some((seat) => !this.playerScoreValid(seat)) || !scores.every(isValidDominionScore)) {
      return this.i18n.translate('Correct the invalid score fields.');
    }
    return determineDominionWinner(scores) ? null : this.i18n.translate('Enter turns for players tied on the highest score.');
  }

  result(): string {
    const scores = this.activeScores;
    if (scores.some((_, index) => !this.playerScoreValid(index)) || !scores.every(isValidDominionScore)) {
      return this.i18n.translate('Correct the invalid score fields.');
    }
    const winner = determineDominionWinner(scores);
    if (!winner) return this.i18n.translate('Enter turns for players tied on the highest score.');
    return winner.tied ? this.i18n.translate('Match tied') : this.i18n.translate('{{name}} wins', { name: this.activeNames[winner.winnerIndex] });
  }

  async saveGame(): Promise<void> {
    if (this.saving()) return;
    if (this.forfeits.any) return this.forfeits.save();
    if (this.accountMoved()) return;
    const names = this.activeNames.map((name) => name.trim());
    const ids = this.playerIds().slice(0, this.playerCount());
    const savedIds = ids.filter((id): id is string => id !== null);
    if (new Set(savedIds).size !== savedIds.length) {
      this.error.set(this.i18n.translate('Select each saved player only once.'));
      return;
    }
    if (names.some((name) => !name || name.length > 50)) {
      this.error.set(this.i18n.translate('Enter every player name before saving.'));
      return;
    }
    const scores = this.activeScores;
    if (scores.some((_, index) => !this.playerScoreValid(index)) || !scores.every(isValidDominionScore)) {
      this.error.set(this.i18n.translate('Correct the invalid score fields.'));
      return;
    }
    if (!determineDominionWinner(scores)) {
      this.error.set(this.i18n.translate('Enter turns for players tied on the highest score.'));
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    try {
      await this.records.saveDominionGame({
        gameSlug: 'dominion', playerNames: names, playerIds: ids,
        scores: structuredClone(scores), totals: scores.map(dominionTotal),
      });
      this.sheet.finish();
      await this.router.navigateByUrl('/history');
    } catch (error) {
      this.error.set(this.i18n.errorMessage(error, 'Unable to save this game. Please try again.'));
    } finally {
      this.saving.set(false);
    }
  }
}
