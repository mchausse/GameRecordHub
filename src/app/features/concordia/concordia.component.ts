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
  ConcordiaCategory, ConcordiaManualScore, ConcordiaMode, God, Good, GOODS,
  concordiaBreakdown, concordiaManualTotal, concordiaTotal, determineConcordiaWinner,
  emptyConcordiaManualScore, emptyConcordiaScore,
} from './concordia.models';

@Component({
  selector: 'app-concordia',
  imports: [FormsModule, ScorePadComponent, TranslatePipe, ClearOnFocusDirective, ClearOnFocusNumberAccessor],
  templateUrl: './concordia.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './concordia.component.scss',
})
export class ConcordiaComponent implements OnInit {
  private readonly records = inject(GameRecordsService);
  private readonly playersService = inject(PlayersService);
  private readonly table = inject(TableService);
  private readonly router = inject(Router);
  readonly auth = inject(AuthService);
  readonly i18n = inject(I18nService);
  readonly goods = GOODS;
  readonly gods: God[] = ['vesta', 'jupiter', 'saturnus', 'mercurius', 'mars'];
  readonly fields = [
    { key: 'coins', label: 'Coins (sestertii)', max: 9999 },
    { key: 'provinces', label: 'Provinces with houses', max: 12 },
    { key: 'colonists', label: 'Colonists on the board', max: 6 },
  ] as const;
  readonly goodGroups = [
    { key: 'goods', label: 'Goods', max: 12 },
    { key: 'houses', label: 'Houses', max: 15 },
    { key: 'specialists', label: 'Minerva values', max: 65 },
  ] as const;
  readonly categories: ConcordiaCategory[] = ['vesta', 'jupiter', 'saturnus', 'mercurius', 'mars', 'minerva'];
  readonly playerCount = signal(2);
  readonly playerNames = signal(Array.from({ length: 5 }, (_, i) => `Player ${i + 1}`));
  readonly playerIds = signal<Array<string | null>>([null, null, null, null, null]);
  readonly scores = signal(Array.from({ length: 5 }, emptyConcordiaScore));
  readonly manualScores = signal(Array.from({ length: 5 }, emptyConcordiaManualScore));
  readonly scoringMode = signal<ConcordiaMode>('calculated');
  readonly savedPlayers = signal<SavedPlayer[]>([]);
  readonly concordiaHolder = signal<number | null>(null);
  readonly praefectusHolder = signal<number | null>(null);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  /** The players who gave up. */
  readonly forfeits: SheetForfeits = new SheetForfeits({
    slug: 'concordia', names: () => this.activeNames, playerIds: this.playerIds, totals: () => this.activeTotals,
    issue: () => this.sheetIssue(this.forfeits.standing),
    compare: (a, b) => this.playerTotal(a) - this.playerTotal(b) || this.praefectusDistance(b) - this.praefectusDistance(a),
    saved: () => this.sheet.finish(), saving: this.saving, error: this.error,
  });

  private readonly sheet = keepSheet('concordia', {
    seats: { count: this.playerCount, names: this.playerNames, playerIds: this.playerIds, savedPlayers: this.savedPlayers },
    setup: { scoringMode: this.scoringMode },
    scores: { scores: this.scores, manualScores: this.manualScores, concordiaHolder: this.concordiaHolder, praefectusHolder: this.praefectusHolder, forfeits: this.forfeits.list },
  });

  constructor() {
    if (this.sheet.source === 'new') this.table.seat(this, 2, 5, (count) => this.updatePlayerCount(count));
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

  get activeNames(): string[] { return this.playerNames().slice(0, this.playerCount()); }
  get activeScores(): ConcordiaManualScore[] {
    return this.scoringMode() === 'calculated'
      ? this.scores().slice(0, this.playerCount()).map((score) => {
        const { concordia: _bonus, ...deities } = concordiaBreakdown(score, false);
        return deities;
      })
      : this.manualScores().slice(0, this.playerCount());
  }
  get activeTotals(): number[] { return this.activeNames.map((_, index) => this.playerTotal(index)); }

  updatePlayerCount(count: number): void {
    this.playerCount.set(Number(count));
    if (this.concordiaHolder() !== null && this.concordiaHolder()! >= count) this.concordiaHolder.set(null);
    if (this.praefectusHolder() !== null && this.praefectusHolder()! >= count) this.praefectusHolder.set(null);
  }
  updateName(index: number, name: string): void {
    this.playerNames.update((names) => names.map((value, i) => i === index ? name : value));
  }
  selectSavedPlayer(index: number, playerId: string): void {
    selectPlayer(this, this.playerNames, index, playerId);
  }
  updateField(player: number, field: 'coins' | 'provinces' | 'colonists', value: number): void {
    const limits = { coins: 9999, provinces: 12, colonists: 6 };
    this.scores.update((scores) => scores.map((score, i) => i === player
      ? { ...score, [field]: this.normalize(value, limits[field]) } : score));
  }
  updateGood(player: number, field: 'goods' | 'houses' | 'specialists', good: Good, value: number): void {
    const limits = { goods: 12, houses: 15, specialists: 65 };
    this.scores.update((scores) => scores.map((score, i) => i === player
      ? { ...score, [field]: { ...score[field], [good]: this.normalize(value, limits[field]) } } : score));
  }
  updateCards(player: number, god: God, value: number): void {
    this.scores.update((scores) => scores.map((score, i) => i === player
      ? { ...score, cards: { ...score.cards, [god]: this.normalize(value, 65) } } : score));
  }
  updateManual(player: number, category: ConcordiaCategory, value: number): void {
    this.manualScores.update((scores) => scores.map((score, i) => i === player
      ? { ...score, [category]: this.normalize(value, 9999) } : score));
  }
  playerTotal(index: number): number {
    return this.scoringMode() === 'calculated'
      ? concordiaTotal(this.scores()[index], this.concordiaHolder() === index)
      : concordiaManualTotal(this.manualScores()[index], this.concordiaHolder() === index);
  }
  categoryTotal(player: number, category: ConcordiaCategory): number {
    return this.scoringMode() === 'calculated'
      ? concordiaBreakdown(this.scores()[player], false)[category]
      : this.manualScores()[player][category];
  }
  winnerName(): string | null {
    const holder = this.praefectusHolder();
    if (holder === null) return null;
    return this.activeNames[determineConcordiaWinner(this.activeTotals, holder)];
  }

  /** What keeps these players from having a final result, already translated. */
  private sheetIssue(seats: number[]): string | null {
    if (this.concordiaHolder() === null || this.praefectusHolder() === null) {
      return this.i18n.translate('Select both card holders before saving.');
    }
    if (this.scoringMode() !== 'calculated') return null;
    const over = (field: 'houses' | 'goods', limit: number) =>
      seats.some((seat) => GOODS.reduce((sum, good) => sum + this.scores()[seat][field][good], 0) > limit);
    return over('houses', 15) ? this.i18n.translate('A player cannot have more than 15 houses.')
      : over('goods', 12) ? this.i18n.translate('A player cannot have more than 12 goods.') : null;
  }

  /** The Praefectus Magnus passes counterclockwise, and the first tied player to have it wins. */
  private praefectusDistance(seat: number): number {
    return ((this.praefectusHolder() ?? 0) - seat + this.playerCount()) % this.playerCount();
  }

  async saveGame(): Promise<void> {
    if (this.saving()) return;
    if (this.forfeits.any) return this.forfeits.save();
    const names = this.activeNames.map((name) => name.trim());
    const ids = this.playerIds().slice(0, this.playerCount());
    const savedIds = ids.filter((id): id is string => id !== null);
    if (names.some((name) => !name)) {
      this.error.set(this.i18n.translate('Enter every player name before saving.'));
      return;
    }
    if (new Set(savedIds).size !== savedIds.length) {
      this.error.set(this.i18n.translate('Select each saved player only once.'));
      return;
    }
    const issue = this.sheetIssue(names.map((_, seat) => seat));
    const concordiaHolder = this.concordiaHolder();
    const praefectusHolder = this.praefectusHolder();
    if (issue || concordiaHolder === null || praefectusHolder === null) {
      this.error.set(issue);
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    try {
      await this.records.saveConcordiaGame({
        gameSlug: 'concordia', playerNames: names, playerIds: ids,
        scoringMode: this.scoringMode(), scores: structuredClone(this.activeScores),
        ...(this.scoringMode() === 'calculated'
          ? { calculatedScores: structuredClone(this.scores().slice(0, this.playerCount())) } : {}),
        totals: this.activeTotals, concordiaHolder, praefectusHolder,
      });
      this.sheet.finish();
      await this.router.navigateByUrl('/history');
    } catch (error) {
      this.error.set(this.i18n.errorMessage(error, 'Unable to save this game. Please try again.'));
    } finally {
      this.saving.set(false);
    }
  }
  private normalize(value: number, max: number): number {
    return Number.isFinite(Number(value)) ? Math.max(0, Math.min(max, Math.round(Number(value)))) : 0;
  }
}
