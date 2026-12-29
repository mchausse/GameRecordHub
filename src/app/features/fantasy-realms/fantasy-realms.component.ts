import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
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
import { loadSavedPlayers, playersIssue } from '../../shared/sheet-players';
import { SCORE_SHEETS, ScoreSheetScore, compareScoreSheets, completeScores, scoreSheetTotal, scoreSheetWinner } from '../score-sheets/score-sheets.models';
import {
  CHANGE_SUITS, MAX_HAND, REALM_CARDS, RealmHand, RealmName, SUITS, emptyHand, handIssue, realmId, realmTargets, scoreHand, tidyHand, toHandInputs,
} from './fantasy-realms.models';

const SLUG = 'fantasy-realms';
type Choice = 'shapeshifter' | 'mirage' | 'doppelganger' | 'bookCard';

@Component({
  selector: 'app-fantasy-realms',
  imports: [FormsModule, ScorePadComponent, TranslatePipe],
  templateUrl: './fantasy-realms.component.html',
  styleUrl: './fantasy-realms.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class FantasyRealmsComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly records = inject(GameRecordsService);
  private readonly playersService = inject(PlayersService);
  private readonly table = inject(TableService);
  readonly auth = inject(AuthService);
  readonly i18n = inject(I18nService);
  readonly definition = SCORE_SHEETS[SLUG];
  readonly counts = [2, 3, 4, 5, 6];
  readonly suits = SUITS.map((suit) => ({ suit, cards: REALM_CARDS.filter((card) => card.suit === suit) }));
  readonly changeSuits = CHANGE_SUITS;
  readonly choices: ReadonlyArray<{ key: Choice; holder: RealmName; label: string }> = [
    { key: 'shapeshifter', holder: 'Shapeshifter', label: 'Shapeshifter copies' },
    { key: 'mirage', holder: 'Mirage', label: 'Mirage copies' },
    { key: 'doppelganger', holder: 'Doppelgänger', label: 'Doppelgänger copies' },
    { key: 'bookCard', holder: 'Book of Changes', label: 'Book of Changes changes' },
  ];
  readonly playerCount = signal(2);
  readonly names = signal(Array.from({ length: 6 }, (_, index) => `Player ${index + 1}`));
  readonly playerIds = signal<Array<string | null>>(Array(6).fill(null));
  readonly hands = signal<RealmHand[]>(Array.from({ length: 6 }, emptyHand));
  /** The player whose hand is being entered. */
  readonly player = signal(0);
  readonly savedPlayers = signal<SavedPlayer[]>([]);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  /** The players who gave up. */
  readonly forfeits: SheetForfeits = new SheetForfeits({
    slug: SLUG, names: () => this.activeNames, playerIds: this.playerIds, totals: () => this.totals,
    issue: () => this.standingIssue,
    compare: (a, b) => compareScoreSheets(SLUG, this.scores[a], this.scores[b]),
    saved: () => this.sheet.finish(), saving: this.saving, error: this.error,
  });

  private readonly sheet = keepSheet(SLUG, {
    seats: { count: this.playerCount, names: this.names, playerIds: this.playerIds, savedPlayers: this.savedPlayers },
    setup: { player: this.player },
    scores: { hands: this.hands, forfeits: this.forfeits.list },
  });

  constructor() {
    if (this.sheet.source === 'new') this.table.seat(this, 2, 6, (count) => this.updateCount(count));
  }

  async ngOnInit(): Promise<void> {
    await loadSavedPlayers(this, this.playersService);
  }

  get activeNames(): string[] { return this.names().slice(0, this.playerCount()); }
  get hand(): RealmHand { return this.hands()[this.player()]; }
  /** The cards of the hand in view, with what each one scores so far. */
  get handScores() { return scoreHand(this.hand).map((score) => ({ ...score, card: REALM_CARDS[score.id - 1] })); }
  get handChoices() {
    return this.choices.map((choice) => ({ ...choice, targets: realmTargets(this.hand, choice.holder).map((id) => REALM_CARDS[id - 1]) }))
      .filter(({ targets }) => targets.length);
  }

  /** Hands are scored as they are entered, so totals show before every hand is complete. */
  get scores(): ScoreSheetScore[] {
    return completeScores(SLUG, this.hands().slice(0, this.playerCount())
      .map((hand) => ({ values: [0, 0, 0], tieBreak: 0, inputs: toHandInputs(hand) })));
  }
  get totals(): number[] { return this.scores.map((score) => scoreSheetTotal(SLUG, score)); }
  get issue(): string | null {
    return this.hands().slice(0, this.playerCount()).map(handIssue).find((issue) => issue !== null) ?? null;
  }

  private get standingIssue(): string | null {
    const issue = this.forfeits.standing.map((seat) => handIssue(this.hands()[seat])).find((found) => found !== null);
    return issue ? this.i18n.translate(issue) : null;
  }

  /** The player who holds a card, or -1. */
  holder(id: number): number {
    return this.hands().slice(0, this.playerCount()).findIndex(({ cards }) => cards.includes(id));
  }

  canTake(id: number): boolean {
    const { cards } = this.hand;
    const holder = this.holder(id);
    return holder === this.player()
      || (holder === -1 && cards.length < ([...cards, id].includes(realmId('Necromancer')) ? MAX_HAND : MAX_HAND - 1));
  }

  toggle(id: number): void {
    if (!this.canTake(id)) return;
    const { cards } = this.hand;
    this.updateHand({ cards: cards.includes(id) ? cards.filter((card) => card !== id) : [...cards, id] });
  }

  updateHand(change: Partial<RealmHand>): void {
    this.hands.update((hands) => hands.map((hand, index) => index === this.player() ? tidyHand({ ...hand, ...change }) : hand));
  }

  updateChoice(key: Choice, id: number): void {
    this.updateHand({ [key]: id });
  }

  updateCount(value: number): void {
    const count = Number(value);
    if (!this.counts.includes(count)) throw new Error('Invalid player count.');
    // Players who leave the table give their cards back.
    this.hands.update((hands) => hands.map((hand, index) => index < count ? hand : emptyHand()));
    this.playerCount.set(count);
    this.player.update((player) => Math.min(player, count - 1));
  }

  updateName(index: number, name: string): void {
    this.names.update((names) => names.map((value, i) => i === index ? name : value));
  }

  selectSavedPlayer(index: number, playerId: string): void {
    selectPlayer(this, this.names, index, playerId);
  }

  result(): string {
    if (this.issue) return this.i18n.translate(this.issue);
    const winner = scoreSheetWinner(SLUG, this.scores);
    return winner === null ? this.i18n.translate('Match tied') : this.i18n.translate('{{name}} wins', { name: this.activeNames[winner] });
  }

  async saveGame(): Promise<void> {
    if (this.forfeits.any) return this.forfeits.save();
    const names = this.activeNames.map((name) => name.trim());
    const playerIds = this.playerIds().slice(0, this.playerCount());
    const issue = this.issue ?? playersIssue(names, playerIds);
    if (issue) {
      this.error.set(this.i18n.translate(issue));
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    try {
      await this.records.saveScoreSheetGame({ gameSlug: SLUG, playerNames: names, playerIds, scores: this.scores });
      this.sheet.finish();
      await this.router.navigateByUrl('/history');
    } catch (error) {
      this.error.set(this.i18n.errorMessage(error, 'Unable to save this game. Please try again.'));
    } finally {
      this.saving.set(false);
    }
  }
}
