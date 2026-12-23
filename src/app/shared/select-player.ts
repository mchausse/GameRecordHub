import { Signal, WritableSignal } from '@angular/core';

import { SavedPlayer } from '../core/players/player.models';

interface Seats {
  playerCount: Signal<number>;
  playerIds: WritableSignal<Array<string | null>>;
  savedPlayers: Signal<SavedPlayer[]>;
}

/**
 * Puts a saved player in a seat, or a temporary one when the id is empty. Seats beyond the player
 * count keep their player in case they come back, unless that player now sits somewhere else.
 */
export function selectPlayer(seats: Seats, names: WritableSignal<string[]>, index: number, id: string): void {
  const freed = (seat: number) => !!id && seat !== index && seat >= seats.playerCount() && seats.playerIds()[seat] === id;
  const name = seats.savedPlayers().find((player) => player.id === id)?.name;
  names.update((current) => current.map((value, seat) =>
    seat === index ? name ?? `Player ${seat + 1}` : freed(seat) ? `Player ${seat + 1}` : value));
  seats.playerIds.update((ids) => ids.map((value, seat) => seat === index ? id || null : freed(seat) ? null : value));
}
