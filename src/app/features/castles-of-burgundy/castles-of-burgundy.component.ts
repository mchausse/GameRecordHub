import { Component, ElementRef, HostListener, Injector, OnInit, afterNextRender, effect, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { keepSheet } from '../../core/drafts/keep-sheet';
import { UnfinishedGamesService } from '../../core/drafts/unfinished-games.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { ScorePadComponent } from '../../shared/score-pad/score-pad.component';
import { SheetForfeits } from '../../shared/sheet-forfeits';
import { SavedPlayer } from '../../core/players/player.models';
import { PlayersService } from '../../core/players/players.service';
import { TableService } from '../../core/players/table.service';
import {
  BurgundyFinalScore, BurgundyPlayer, BurgundyPlayerCount,
  burgundyFinalPoints, burgundyResults, burgundyTotal,
  determineBurgundyWinner, emptyBurgundyPlayer,
} from './castles-of-burgundy.models';
import { CastlesOfBurgundyService } from './castles-of-burgundy.service';

type BurgundyField = 'running' | 'emptySpaces' | keyof BurgundyFinalScore;

@Component({
  selector: 'app-castles-of-burgundy',
  imports: [FormsModule, ScorePadComponent, TranslatePipe],
  templateUrl: './castles-of-burgundy.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class CastlesOfBurgundyComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly i18n = inject(I18nService);
  private readonly records = inject(CastlesOfBurgundyService);
  private readonly playersService = inject(PlayersService);
  private readonly table = inject(TableService);
  private readonly unfinished = inject(UnfinishedGamesService);
  private readonly router = inject(Router);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly injector = inject(Injector);

  readonly players = signal<BurgundyPlayer[]>([emptyBurgundyPlayer(0), emptyBurgundyPlayer(1)]);
  readonly savedPlayers = signal<SavedPlayer[]>([]);
  /** The version of the game in the account that this sheet continues, or null when it is not there. */
  readonly revision = signal<number | null>(null);
  /** The version of another game that is in the account instead. It only has room for one. */
  private otherRevision: number | null = null;
  readonly loaded = signal(false);
  readonly saving = signal(false);
  readonly dirty = signal(false);
  readonly error = signal<string | null>(null);
  readonly message = signal<string | null>(null);
  readonly ownerUid = signal<string | null>(null);
  /** Rejected entries as typed, by "player:field". The player keeps the last valid value. */
  readonly invalidFields = signal<ReadonlyMap<string, number | null>>(new Map());
  /** The players who gave up. */
  readonly forfeits: SheetForfeits = new SheetForfeits({
    slug: 'castles-of-burgundy', names: () => this.names, playerIds: () => this.playerIds, totals: () => this.totals,
    issue: () => this.standingIssue(),
    compare: (a, b) => this.totals[a] - this.totals[b]
      || (this.players()[b].emptySpaces ?? 0) - (this.players()[a].emptySpaces ?? 0)
      || (this.players()[a].finalTurnOrder ?? 0) - (this.players()[b].finalTurnOrder ?? 0),
    blocked: () => !this.accountMatches(),
    saved: () => this.finishForfeited(), saving: this.saving, error: this.error,
  });
  private readonly sheet = keepSheet('castles-of-burgundy', {
    seats: {
      count: Object.assign(() => this.players().length, { set: () => {} }),
      names: Object.assign(() => this.names, {
        set: (names: string[]) => this.players.update((players) => players.map((player, i) => ({ ...player, name: names[i] }))),
      }),
      playerIds: Object.assign(() => this.playerIds, {
        set: (ids: Array<string | null>) => this.players.update((players) => players.map((player, i) => ({ ...player, playerId: ids[i] }))),
      }),
      savedPlayers: this.savedPlayers,
    },
    setup: { revision: this.revision },
    scores: {
      players: this.players,
      forfeits: this.forfeits.list,
      invalidFields: Object.assign(() => [...this.invalidFields()], {
        set: (entries: Array<[string, number | null]>) => this.invalidFields.set(new Map(entries)),
      }),
    },
    started: () => this.forfeits.any || this.invalidFields().size > 0 || this.players().some(({ running, finalScore, emptySpaces, finalTurnOrder }) =>
      running > 0 || emptySpaces !== null || finalTurnOrder !== null || Object.values(finalScore).some((value) => value > 0)),
  });

  constructor() {
    if (this.sheet.source !== 'new') this.dirty.set(true);
    effect(() => {
      if (this.loaded() && (this.auth.user()?.uid ?? null) !== this.ownerUid()) {
        this.players.set([emptyBurgundyPlayer(0), emptyBurgundyPlayer(1)]);
        this.forfeits.list.set([]);
        this.invalidFields.set(new Map());
        this.revision.set(null);
        this.dirty.set(false);
        this.loaded.set(false);
        this.error.set(this.i18n.translate('Your account changed. Reload this page.'));
      }
    });
  }

  @HostListener('window:beforeunload', ['$event'])
  beforeUnload(event: BeforeUnloadEvent): void {
    // Every change is kept on this device, unless the browser blocks it.
    if (this.dirty() && this.sheet.lost()) event.preventDefault();
  }

  readonly fields: ReadonlyArray<{ key: BurgundyField; label: string; max: number; group?: string }> = [
    { key: 'running', label: 'Score on the track before final scoring', max: 9000 },
    { key: 'unsoldGoods', label: 'Unsold goods tiles', max: 42, group: 'Final scoring' },
    { key: 'silverlings', label: 'Remaining Silverlings', max: 999 },
    { key: 'workers', label: 'Remaining workers', max: 999 },
    { key: 'knowledge15SoldTypes', label: 'Tile 15: different sold goods types', max: 6 },
    { key: 'knowledge16To23Buildings', label: 'Tiles 16–23: matching buildings', max: 12 },
    { key: 'knowledge24AnimalTypes', label: 'Tile 24: different animal types', max: 4 },
    { key: 'knowledge25SoldTiles', label: 'Tile 25: sold goods tiles', max: 42 },
    { key: 'knowledge26Bonuses', label: 'Tile 26: colour bonus tiles', max: 6 },
    { key: 'emptySpaces', label: 'Empty estate spaces', max: 37, group: 'Tie-break details' },
  ];

  async ngOnInit(): Promise<void> {
    await this.auth.ready;
    const uid = this.auth.user()?.uid ?? null;
    this.ownerUid.set(uid);
    if (!uid) {
      this.loaded.set(true);
      return;
    }
    try {
      const [draft, savedPlayers] = await Promise.all([this.records.loadDraft(), this.playersService.list()]);
      if (this.auth.user()?.uid !== uid) throw new Error('Your account changed. Reload this page.');
      const continued = this.continuesDraft(draft?.revision ?? null);
      const opened = !!draft && continued && this.opensDraft(draft.revision);
      this.revision.set(draft && continued ? draft.revision : null);
      this.otherRevision = draft && !continued ? draft.revision : null;
      if (draft && opened) {
        this.players.set(draft.players);
        this.forfeits.list.set([]);
        this.invalidFields.set(new Map());
        this.dirty.set(false);
        this.message.set(this.i18n.translate('Saved game restored.'));
      }
      if (!opened && this.sheet.source === 'new') {
        this.table.seat(this, 2, 4, (count) => this.setPlayerCount(count));
        // Nothing has been scored yet, so leaving needs no warning.
        this.dirty.set(false);
      }
      this.savedPlayers.set(savedPlayers);
      this.loaded.set(true);
    } catch (error) {
      this.error.set(this.errorMessage(error, 'Unable to load your saved game. Reload to try again.'));
    }
  }

  /** Whether this sheet is the game in the account. Other unfinished games can be open next to it. */
  private continuesDraft(revision: number | null): boolean {
    if (revision === null) return false;
    if (this.sheet.source !== 'new') return this.revision() !== null;
    // The home page already lists it, so opening the sheet from the library starts a new game.
    const listed = this.unfinished.games().some(({ slug, state }) => slug === 'castles-of-burgundy' && state['revision'] === revision);
    return !listed && confirm(this.i18n.translate('Your account has an unfinished game. Continue it? Cancel starts a new game.'));
  }

  /** Whether to show the scores in the account instead of the ones on this device. */
  private opensDraft(revision: number): boolean {
    return this.sheet.source === 'new' || (this.revision() !== revision && !confirm(this.i18n.translate(
      'This game was changed on another device. Keep the scores from this device? Cancel opens the other scores.',
    )));
  }

  get playerCount(): BurgundyPlayerCount { return this.players().length as BurgundyPlayerCount; }
  get names(): string[] { return this.players().map(({ name }) => name); }
  get playerIds(): Array<string | null> { return this.players().map(({ playerId }) => playerId); }
  get totals(): number[] { return this.players().map(burgundyTotal); }

  setPlayerCount(count: number): void {
    if (![2, 3, 4].includes(count)) return;
    const players = this.players();
    if (count < players.length && !confirm(this.i18n.translate('Removing players also removes their scores. Continue?'))) return;
    const next = players.slice(0, count).map((player) =>
      player.finalTurnOrder !== null && player.finalTurnOrder > count ? { ...player, finalTurnOrder: null } : player);
    while (next.length < count) next.push(emptyBurgundyPlayer(next.length));
    this.players.set(next);
    this.invalidFields.update((fields) => new Map([...fields].filter(([key]) => Number(key.split(':')[0]) < count)));
    this.markDirty();
  }

  updateName(index: number, name: string): void {
    this.updatePlayer(index, { name });
  }

  selectSavedPlayer(index: number, id: string): void {
    const saved = this.savedPlayers().find((player) => player.id === id);
    if (id && (!saved || this.players().some((player, i) => i !== index && player.playerId === id))) return;
    this.updatePlayer(index, { playerId: saved?.id ?? null, name: saved?.name ?? `Player ${index + 1}` });
  }

  setField(index: number, field: BurgundyField, value: number | null): void {
    const blank = value === null || value === undefined;
    // Empty spaces only matter for ties, so they can stay blank. Every other field needs a number.
    if (!(blank && field === 'emptySpaces') && !this.validInteger(index, field, value)) return;
    this.clearInvalid(index, field);
    if (field === 'running') this.updatePlayer(index, { running: Number(value) });
    else if (field === 'emptySpaces') this.updatePlayer(index, { emptySpaces: blank ? null : Number(value) });
    else this.updatePlayer(index, { finalScore: { ...this.players()[index].finalScore, [field]: Number(value) } });
  }

  setTurnOrder(index: number, finalTurnOrder: number | null): void {
    this.updatePlayer(index, { finalTurnOrder });
  }

  /** What an input shows: the rejected entry until it is corrected, otherwise the saved value. */
  entered(index: number, field: BurgundyField): number | null {
    const key = `${index}:${field}`;
    if (this.invalidFields().has(key)) return this.invalidFields().get(key)!;
    const player = this.players()[index];
    return field === 'running' || field === 'emptySpaces' ? player[field] : player.finalScore[field];
  }

  finalPoints(player: BurgundyPlayer): number { return burgundyFinalPoints(player.finalScore); }
  total(player: BurgundyPlayer): number { return burgundyTotal(player); }

  winnerName(): string | null {
    try {
      return this.players()[determineBurgundyWinner(burgundyResults(this.players()))].name;
    } catch {
      return null;
    }
  }

  async saveDraft(): Promise<void> {
    if (this.saving() || !this.canSave()) return;
    if (this.otherRevision !== null && !confirm(this.i18n.translate(
      'Your account can keep one unfinished game, and it already has another one. Replace it?',
    ))) return;
    this.saving.set(true);
    this.error.set(null);
    try {
      this.revision.set(await this.records.saveDraft(structuredClone(this.players()), this.otherRevision ?? this.revision()));
      this.otherRevision = null;
      this.dirty.set(false);
      this.invalidFields.set(new Map());
      this.message.set(this.i18n.translate('Progress saved to your account.'));
    } catch (error) {
      this.error.set(this.errorMessage(error, 'Unable to save progress. Please try again.'));
    } finally {
      this.saving.set(false);
    }
  }

  /** Like determineBurgundyWinner, only the players still in the game need their tie-break details. */
  private standingIssue(): string | null {
    const { standing } = this.forfeits;
    const players = standing.map((seat) => this.players()[seat]);
    if (standing.some((seat) => [...this.invalidFields().keys()].some((key) => key.startsWith(`${seat}:`)))) {
      return this.i18n.translate('Correct the invalid score fields.');
    }
    return players.some(({ emptySpaces, finalTurnOrder }) => emptySpaces === null || finalTurnOrder === null)
      || new Set(players.map(({ finalTurnOrder }) => finalTurnOrder)).size !== players.length
      ? this.i18n.translate('Enter tie-break details for every player') : null;
  }

  private async finishForfeited(): Promise<void> {
    this.dirty.set(false);
    this.sheet.finish();
    const revision = this.revision();
    if (revision === null) return;
    try {
      await this.records.discardDraft(revision);
    } catch (error) {
      // The game is in the history already, so saving it again would add it twice.
      console.error('Unable to remove the unfinished game from the account.', error);
    }
  }

  async complete(): Promise<void> {
    if (this.saving()) return;
    if (this.forfeits.any) return this.forfeits.save();
    if (!this.canSave()) return;
    try {
      determineBurgundyWinner(burgundyResults(this.players()));
    } catch (error) {
      this.error.set(this.errorMessage(error, 'Enter the final tie-break details.'));
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    try {
      await this.records.complete(structuredClone(this.players()), this.revision());
      this.dirty.set(false);
      this.sheet.finish();
      await this.router.navigateByUrl('/history');
    } catch (error) {
      this.error.set(this.errorMessage(error, 'Unable to save this game. Please try again.'));
    } finally {
      this.saving.set(false);
    }
  }

  async discard(): Promise<void> {
    if (this.saving()) return;
    if (!confirm(this.i18n.translate('Discard this unfinished game? This cannot be undone.'))) return;
    if (!this.accountMatches()) return;
    this.saving.set(true);
    try {
      if (this.revision() !== null) await this.records.discardDraft(this.revision()!);
      this.players.set([emptyBurgundyPlayer(0), emptyBurgundyPlayer(1)]);
      this.forfeits.list.set([]);
      this.revision.set(null);
      this.dirty.set(false);
      this.invalidFields.set(new Map());
      this.error.set(null);
      this.message.set(this.i18n.translate('Unfinished game discarded.'));
    } catch (error) {
      this.error.set(this.errorMessage(error, 'Unable to discard this game. Please try again.'));
    } finally {
      this.saving.set(false);
    }
  }

  private canSave(): boolean {
    if (!this.accountMatches()) return false;
    const firstInvalid = this.invalidFields().keys().next().value;
    if (firstInvalid !== undefined) {
      const index = Number(firstInvalid.split(':')[0]);
      const name = this.players()[index].name.trim()
        || this.i18n.translate('Player {{number}}', { number: index + 1 });
      this.error.set(this.i18n.translate('Correct the invalid fields for {{name}} before saving.', { name }));
      afterNextRender(() => {
        this.host.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      }, { injector: this.injector });
      return false;
    }
    if (this.players().some((player) => !player.name.trim() || player.name.length > 50)) {
      this.error.set(this.i18n.translate('Enter every player name before saving.'));
      return false;
    }
    const ids = this.players().map((player) => player.playerId).filter((id): id is string => id !== null);
    if (new Set(ids).size !== ids.length) {
      this.error.set(this.i18n.translate('Select each saved player only once.'));
      return false;
    }
    return true;
  }

  private accountMatches(): boolean {
    if (!this.auth.user() || this.auth.user()?.uid !== this.ownerUid()) {
      this.error.set(this.i18n.translate('Your account changed. Reload this page.'));
      return false;
    }
    return true;
  }

  private validInteger(index: number, field: BurgundyField, value: number | null): boolean {
    const max = this.fields.find(({ key }) => key === field)!.max;
    if (value !== null && value !== undefined && Number.isInteger(Number(value)) && Number(value) >= 0 && Number(value) <= max) return true;
    this.invalidFields.update((fields) => new Map(fields).set(`${index}:${field}`, value ?? null));
    this.error.set(this.i18n.translate('Enter a whole number from {{min}} to {{max}}.', { min: 0, max }));
    return false;
  }

  private clearInvalid(index: number, field: BurgundyField): void {
    this.invalidFields.update((fields) => {
      const next = new Map(fields);
      next.delete(`${index}:${field}`);
      return next;
    });
  }

  private updatePlayer(index: number, changes: Partial<BurgundyPlayer>): void {
    this.players.update((players) => players.map((player, i) => i === index ? { ...player, ...changes } : player));
    this.markDirty();
  }

  private markDirty(): void {
    this.dirty.set(true);
    this.error.set(null);
    this.message.set(null);
  }

  private errorMessage(error: unknown, fallback: string): string {
    return this.i18n.errorMessage(error, fallback);
  }
}
