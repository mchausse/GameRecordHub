import { Component, ElementRef, HostListener, Injector, OnInit, afterNextRender, effect, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { keepThroughSignIn } from '../../core/drafts/sign-in-draft.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { SavedPlayer } from '../../core/players/player.models';
import { PlayersService } from '../../core/players/players.service';
import {
  BurgundyFinalScore, BurgundyPlayer, BurgundyPlayerCount,
  burgundyFinalPoints, burgundyResults, burgundyTotal,
  determineBurgundyWinner, emptyBurgundyPlayer,
} from './castles-of-burgundy.models';
import { CastlesOfBurgundyService } from './castles-of-burgundy.service';

@Component({
  selector: 'app-castles-of-burgundy',
  imports: [FormsModule, RouterLink, TranslatePipe],
  templateUrl: './castles-of-burgundy.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './castles-of-burgundy.component.scss',
})
export class CastlesOfBurgundyComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly i18n = inject(I18nService);
  private readonly records = inject(CastlesOfBurgundyService);
  private readonly playersService = inject(PlayersService);
  private readonly router = inject(Router);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly injector = inject(Injector);

  readonly players = signal<BurgundyPlayer[]>([emptyBurgundyPlayer(0), emptyBurgundyPlayer(1)]);
  readonly savedPlayers = signal<SavedPlayer[]>([]);
  readonly currentPlayer = signal(0);
  readonly revision = signal<number | null>(null);
  readonly loaded = signal(false);
  readonly saving = signal(false);
  readonly dirty = signal(false);
  readonly error = signal<string | null>(null);
  readonly message = signal<string | null>(null);
  readonly ownerUid = signal<string | null>(null);
  /** Rejected entries as typed, by "player:field". The player keeps the last valid value. */
  readonly invalidFields = signal<ReadonlyMap<string, number | null>>(new Map());
  readonly restored = keepThroughSignIn('/games/castles-of-burgundy', {
    players: this.players, currentPlayer: this.currentPlayer,
    invalidFields: Object.assign(() => [...this.invalidFields()], {
      set: (entries: Array<[string, number | null]>) => this.invalidFields.set(new Map(entries)),
    }),
  });

  constructor() {
    if (this.restored) this.dirty.set(true);
    effect(() => {
      if (this.loaded() && (this.auth.user()?.uid ?? null) !== this.ownerUid()) {
        this.players.set([emptyBurgundyPlayer(0), emptyBurgundyPlayer(1)]);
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
    if (this.dirty()) event.preventDefault();
  }

  canLeave(nextUrl?: string): boolean {
    // Signed-out scores are kept through sign-in, so there is nothing to warn about.
    if (nextUrl === '/login' && !this.auth.user()) return true;
    return !this.dirty() || confirm(this.i18n.translate('You have unsaved changes. Leave this page?'));
  }

  readonly finalFields: ReadonlyArray<{ key: keyof BurgundyFinalScore; label: string; max: number }> = [
    { key: 'unsoldGoods', label: 'Unsold goods tiles', max: 42 },
    { key: 'silverlings', label: 'Remaining Silverlings', max: 999 },
    { key: 'workers', label: 'Remaining workers', max: 999 },
    { key: 'knowledge15SoldTypes', label: 'Tile 15: different sold goods types', max: 6 },
    { key: 'knowledge16To23Buildings', label: 'Tiles 16–23: matching buildings', max: 12 },
    { key: 'knowledge24AnimalTypes', label: 'Tile 24: different animal types', max: 4 },
    { key: 'knowledge25SoldTiles', label: 'Tile 25: sold goods tiles', max: 42 },
    { key: 'knowledge26Bonuses', label: 'Tile 26: colour bonus tiles', max: 6 },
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
      const keepEntered = this.restored && (!draft || confirm(this.i18n.translate(
        'Your account already has an unfinished game. Replace it with the scores you just entered? Cancel opens the unfinished game instead.',
      )));
      if (draft) this.revision.set(draft.revision);
      if (draft && !keepEntered) {
        this.players.set(draft.players);
        this.invalidFields.set(new Map());
        this.currentPlayer.set(0);
        this.dirty.set(false);
        this.message.set(this.i18n.translate('Saved game restored.'));
      }
      this.savedPlayers.set(savedPlayers);
      this.loaded.set(true);
    } catch (error) {
      this.error.set(this.errorMessage(error, 'Unable to load your saved game. Reload to try again.'));
    }
  }

  get playerCount(): BurgundyPlayerCount { return this.players().length as BurgundyPlayerCount; }
  get player(): BurgundyPlayer { return this.players()[this.currentPlayer()]; }

  setPlayerCount(count: number): void {
    if (![2, 3, 4].includes(count)) return;
    const players = this.players();
    if (count < players.length && !confirm(this.i18n.translate('Removing players also removes their scores. Continue?'))) return;
    const next = players.slice(0, count).map((player) =>
      player.finalTurnOrder !== null && player.finalTurnOrder > count ? { ...player, finalTurnOrder: null } : player);
    while (next.length < count) next.push(emptyBurgundyPlayer(next.length));
    this.players.set(next);
    this.currentPlayer.set(Math.min(this.currentPlayer(), count - 1));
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

  selectedByAnotherPlayer(index: number, id: string): boolean {
    return this.players().some((player, i) => i !== index && player.playerId === id);
  }

  setRunning(value: number): void {
    if (!this.validInteger('running', value, 0, 9000)) return;
    this.updatePlayer(this.currentPlayer(), { running: Number(value) });
  }

  setFinal(key: keyof BurgundyFinalScore, value: number, max: number): void {
    if (!this.validInteger(key, value, 0, max)) return;
    this.updatePlayer(this.currentPlayer(), { finalScore: { ...this.player.finalScore, [key]: Number(value) } });
  }

  setTieField(field: 'emptySpaces' | 'finalTurnOrder', value: number | null): void {
    if (value !== null && value !== undefined && !this.validInteger(field, value, field === 'emptySpaces' ? 0 : 1,
      field === 'emptySpaces' ? 37 : this.playerCount)) return;
    if (value === null || value === undefined) this.clearInvalid(field);
    this.updatePlayer(this.currentPlayer(), { [field]: value === null || value === undefined ? null : Number(value) });
  }

  /** What an input shows: the rejected entry until it is corrected, otherwise the saved value. */
  entered(index: number, field: string, value: number | null): number | null {
    const key = `${index}:${field}`;
    return this.invalidFields().has(key) ? this.invalidFields().get(key)! : value;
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
    if (!this.canSave()) return;
    this.saving.set(true);
    this.error.set(null);
    try {
      this.revision.set(await this.records.saveDraft(structuredClone(this.players()), this.revision()));
      this.dirty.set(false);
      this.invalidFields.set(new Map());
      this.message.set(this.i18n.translate('Progress saved to your account.'));
    } catch (error) {
      this.error.set(this.errorMessage(error, 'Unable to save progress. Please try again.'));
    } finally {
      this.saving.set(false);
    }
  }

  async complete(): Promise<void> {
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
      await this.router.navigateByUrl('/history');
    } catch (error) {
      this.error.set(this.errorMessage(error, 'Unable to save this game. Please try again.'));
    } finally {
      this.saving.set(false);
    }
  }

  async discard(): Promise<void> {
    if (!confirm(this.i18n.translate('Discard this unfinished game? This cannot be undone.'))) return;
    if (!this.accountMatches()) return;
    this.saving.set(true);
    try {
      if (this.revision() !== null) await this.records.discardDraft(this.revision()!);
      this.players.set([emptyBurgundyPlayer(0), emptyBurgundyPlayer(1)]);
      this.currentPlayer.set(0);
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
      this.currentPlayer.set(index);
      const name = this.players()[index].name.trim()
        || this.i18n.translate('Player {{number}}', { number: index + 1 });
      this.error.set(this.i18n.translate('Correct the invalid fields for {{name}} before saving.', { name }));
      afterNextRender(() => {
        this.host.nativeElement.querySelector<HTMLElement>('.score-panel:not([hidden]) [aria-invalid="true"]')?.focus();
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

  private validInteger(field: string, value: number, min: number, max: number): boolean {
    if (value !== null && value !== undefined && Number.isInteger(Number(value)) && Number(value) >= min && Number(value) <= max) {
      this.clearInvalid(field);
      return true;
    }
    this.invalidFields.update((fields) => new Map(fields).set(`${this.currentPlayer()}:${field}`, value ?? null));
    this.error.set(this.i18n.translate('Enter a whole number from {{min}} to {{max}}.', { min, max }));
    return false;
  }

  private clearInvalid(field: string): void {
    this.invalidFields.update((fields) => {
      const next = new Map(fields);
      next.delete(`${this.currentPlayer()}:${field}`);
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
