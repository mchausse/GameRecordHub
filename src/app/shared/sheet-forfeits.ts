import { WritableSignal, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

import { AuthService } from '../core/auth/auth.service';
import { forfeitPlaces, forfeitWinner, standingSeats } from '../core/games/forfeits';
import { GameRecordsService, GameSlug } from '../core/games/game-records.service';
import { I18nService } from '../core/i18n/i18n.service';
import { playersIssue } from './sheet-players';

export interface Forfeit {
  seat: number;
  /** The first round this player did not play, in games of rounds. */
  round: number;
}

interface ForfeitSheet {
  slug: GameSlug;
  names: () => string[];
  playerIds: () => Array<string | null>;
  totals: () => Array<number | null>;
  /** Why the players still in the game have no final result yet, already translated, or null when they do. */
  issue: () => string | null;
  /** Orders two players still in the game: positive when the first one did better, 0 when they are tied. */
  compare: (a: number, b: number) => number;
  /** The first round a player who leaves now does not play. */
  round?: () => number;
  /** Refuses to save, and shows why. */
  blocked?: () => boolean;
  /** Runs once the game is in the history. */
  saved: () => void | Promise<void>;
  saving: WritableSignal<boolean>;
  error: WritableSignal<string | null>;
}

/** The players of a score sheet who gave up. The others play on until only one is left, who wins. */
export class SheetForfeits {
  /** Kept with the unfinished game. */
  readonly list = signal<Forfeit[]>([]);
  private readonly auth = inject(AuthService);
  private readonly records = inject(GameRecordsService);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18nService);

  constructor(private readonly sheet: ForfeitSheet) {}

  private get count(): number { return this.sheet.names().length; }

  get seats(): number[] {
    return this.list().map(({ seat }) => seat).filter((seat) => seat < this.count).sort((a, b) => a - b);
  }

  get any(): boolean { return this.seats.length > 0; }

  /** The players still in the game. */
  get standing(): number[] { return standingSeats(this.count, this.seats); }

  has(seat: number): boolean { return this.seats.includes(seat); }

  /** Whether a player had left by this round. */
  leftBy(seat: number, round: number): boolean {
    return this.list().some((forfeit) => forfeit.seat === seat && forfeit.round <= round);
  }

  get issue(): string | null { return this.standing.length > 1 ? this.sheet.issue() : null; }

  private get places(): number[] { return forfeitPlaces(this.count, this.seats, this.sheet.compare); }

  get leaders(): number[] {
    return this.issue === null ? this.places.flatMap((place, seat) => place === 1 ? [seat] : []) : [];
  }

  result(): string {
    const { issue } = this;
    if (issue !== null) return issue;
    const winner = forfeitWinner(this.places);
    return winner === null ? this.i18n.translate('Match tied') : this.i18n.translate('{{name}} wins', { name: this.sheet.names()[winner] });
  }

  /** The game ends right away when this leaves a single player. */
  async forfeit(seat: number): Promise<void> {
    const others = this.standing.filter((other) => other !== seat);
    if (this.sheet.saving() || this.has(seat) || !others.length) return;
    const names = this.sheet.names();
    const last = others.length === 1;
    if (last && !confirm(this.i18n.translate('{{name}} forfeits and {{winner}} wins. End the game?', { name: names[seat], winner: names[others[0]] }))) return;
    this.sheet.error.set(null);
    this.list.update((list) => [...list.filter((forfeit) => forfeit.seat !== seat), { seat, round: this.sheet.round?.() ?? 0 }]);
    if (!last) return;
    // Right after the page opens, it is not known yet who is signed in.
    await this.auth.ready;
    // Visitors sign in first. The sheet keeps the forfeit until they return.
    if (this.auth.user() && this.has(seat) && this.standing.length === 1) await this.save();
  }

  undo(seat: number): void {
    if (!this.sheet.saving()) this.list.update((list) => list.filter((forfeit) => forfeit.seat !== seat));
  }

  async save(): Promise<void> {
    const { sheet, issue } = this;
    if (sheet.saving() || sheet.blocked?.()) return;
    const names = sheet.names().map((name) => name.trim());
    const playerIds = sheet.playerIds().slice(0, names.length);
    const people = playersIssue(names, playerIds);
    if (issue !== null || people) {
      sheet.error.set(issue ?? this.i18n.translate(people!));
      return;
    }
    sheet.saving.set(true);
    sheet.error.set(null);
    try {
      await this.records.saveForfeitedGame({
        gameSlug: sheet.slug, playerNames: names, playerIds, forfeited: this.seats, places: this.places, totals: sheet.totals(),
      });
      await sheet.saved();
      await this.router.navigateByUrl('/history');
    } catch (error) {
      sheet.error.set(this.i18n.errorMessage(error, 'Unable to save this game. Please try again.'));
    } finally {
      sheet.saving.set(false);
    }
  }
}
