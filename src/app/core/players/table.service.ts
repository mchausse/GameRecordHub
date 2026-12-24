import { Injectable, WritableSignal, computed, inject, signal } from '@angular/core';

import { AuthService } from '../auth/auth.service';
import { SavedPlayer } from './player.models';
import { PlayersService } from './players.service';

/** The seat of someone without a saved player. */
export const GUEST = 'guest';
/** No supported game seats more. */
export const MAX_SEATS = 10;

export interface SeatedSheet {
  savedPlayers: WritableSignal<SavedPlayer[]>;
  selectSavedPlayer(index: number, playerId: string): void;
}

/** Who is playing, chosen on Home and kept from game to game until the page is reloaded. */
@Injectable({ providedIn: 'root' })
export class TableService {
  private readonly auth = inject(AuthService);
  private readonly playersService = inject(PlayersService);
  private readonly table = signal<{ uid: string; players: SavedPlayer[]; seats: string[] } | null>(null);
  /** Another account never sees this one's players. */
  private readonly current = computed(() => {
    const table = this.table();
    return table && table.uid === this.auth.user()?.uid ? table : null;
  });
  readonly players = computed(() => this.current()?.players ?? []);
  /** Player ids, or GUEST, in the order they were chosen. */
  readonly seats = computed(() => this.current()?.seats ?? []);

  async load(): Promise<void> {
    const uid = this.auth.user()?.uid;
    if (!uid) return;
    const players = await this.playersService.list();
    if (this.auth.user()?.uid !== uid) return;
    const seats = this.seats().filter((seat) => seat === GUEST || players.some(({ id }) => id === seat));
    this.table.set({ uid, players, seats });
  }

  toggle(seat: string): void {
    const current = this.current();
    if (!current) return;
    const { seats } = current;
    if (seats.includes(seat)) this.table.set({ ...current, seats: seats.filter((id) => id !== seat) });
    else if (seats.length < MAX_SEATS) this.table.set({ ...current, seats: [...seats, seat] });
  }

  /** Opens a sheet with these players, as many as the game allows, in the order they were chosen. */
  seat(sheet: SeatedSheet, min: number, max: number, setCount?: (count: number) => void): void {
    const seats = this.seats().slice(0, max);
    if (!seats.length) return;
    sheet.savedPlayers.set(this.players());
    setCount?.(Math.max(min, seats.length));
    seats.forEach((id, index) => { if (id !== GUEST) sheet.selectSavedPlayer(index, id); });
  }
}
