import { Location } from '@angular/common';
import { DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

import { AuthService } from '../auth/auth.service';
import type { GameSlug } from '../games/game-records.service';
import type { SavedPlayer } from '../players/player.models';
import { SignInDraftService } from './sign-in-draft.service';
import { UnfinishedGamesService } from './unfinished-games.service';

/** The query parameter that names the unfinished game a score sheet continues. */
export const GAME_PARAM = 'game';

/** A writable signal, or anything that reads and writes like one. */
export interface SheetField<T> {
  (): T;
  set(value: T): void;
}

export interface SheetFields {
  /** Who is playing. Names and ids can include seats beyond the count. */
  seats: {
    count: SheetField<number>;
    names: SheetField<string[]>;
    playerIds: SheetField<Array<string | null>>;
    savedPlayers: () => SavedPlayer[];
  };
  /** Kept with the game, but choosing them does not start it. */
  setup?: Record<string, SheetField<any>>;
  /** Changing any of these starts the game. */
  scores: Record<string, SheetField<any>>;
  /** Replaces comparing the scores with an empty sheet. */
  started?: () => boolean;
}

export interface KeptSheet {
  /** Whether the sheet is new, came back from the login page, or continues an unfinished game. */
  readonly source: 'new' | 'sign-in' | 'unfinished';
  /** Call it once the game is saved to the history, so it is no longer unfinished. */
  finish(): void;
  /** Whether the browser refused to keep the latest scores. */
  lost(): boolean;
}

/** Focusing a field empties it, which is not a score yet. */
const scoresOf = (values: unknown): string => JSON.stringify(values, (_, value: unknown) => value ?? 0);

/** Two games can start in the same millisecond, in two tabs, so the time alone is not enough. */
const newGameId = (): string =>
  [Date.now(), ...crypto.getRandomValues(new Uint32Array(2))].map((part) => part.toString(36)).join('');

/**
 * Saves a score sheet on this device after every change once it has scores, and restores it when its
 * address names an unfinished game or when a visitor returns from signing in. Call it from a
 * constructor or field initializer, after the fields it lists and before filling them.
 */
export function keepSheet(slug: GameSlug, { seats, setup, scores, started }: SheetFields): KeptSheet {
  const drafts = inject(SignInDraftService);
  const unfinished = inject(UnfinishedGamesService);
  const auth = inject(AuthService);
  const location = inject(Location);
  const url = `/games/${slug}`;

  const fields: Record<string, SheetField<any>> = {
    ...setup, ...scores, playerCount: seats.count, names: seats.names, playerIds: seats.playerIds,
  };
  const readAll = (from: Record<string, SheetField<any>>) => Object.fromEntries(Object.entries(from).map(([key, field]) => [key, field()]));
  const read = () => readAll(fields);
  const initial = JSON.stringify(read());
  const empty = scoresOf(readAll(scores));
  const hasScores = started ?? (() => scoresOf(readAll(scores)) !== empty);

  const draft = drafts.take(url);
  const game = draft ? null : unfinished.find(inject(ActivatedRoute).snapshot.queryParamMap?.get(GAME_PARAM) ?? null);
  const continued = game?.slug === slug ? game : null;
  const source = draft ? 'sign-in' : continued ? 'unfinished' : 'new';
  const id = draft?.id ?? continued?.id ?? newGameId();
  const state = draft?.state ?? continued?.state;
  if (state) {
    for (const [key, field] of Object.entries(fields)) {
      if (key in state) field.set(state[key]);
    }
  }

  const ready = signal(false);
  let owner: string | null = null;
  /** Set once the game is over or the account changed: nothing may be written after that. */
  let closed = false;
  let kept = continued ? JSON.stringify(continued.state) : null;
  let lost = false;
  /** Whether the latest copy was made before knowing who is signed in, which can take a while on a slow connection. */
  let early = false;
  void auth.ready.then(() => {
    owner = auth.user()?.uid ?? null;
    ready.set(true);
  });

  effect(() => {
    const current = read();
    const uid = auth.user()?.uid ?? null;
    const scored = hasScores();
    const known = ready();
    if (closed) return;
    // The names on this sheet belong to the account that opened it.
    if (known && uid !== owner) {
      closed = true;
      return;
    }
    untracked(() => {
      if (!scored) {
        unfinished.remove(id);
        kept = null;
        return;
      }
      const next = JSON.stringify(current);
      if (next === kept && !(early && known)) return;
      kept = next;
      early = !known;
      lost = !unfinished.put({
        id, uid: known ? uid : continued?.uid ?? null, slug, updatedAt: Date.now(), players: seats.names().slice(0, seats.count()), state: JSON.parse(next) as Record<string, unknown>,
      });
      // Reloading the page then continues this game. The router must not open the sheet again for it.
      if (location.path().split('?')[0] === url) location.replaceState(url, `${GAME_PARAM}=${id}`, location.getState());
    });
  });

  // Saved players may have been renamed or deleted since the game was left.
  effect(() => {
    const players = seats.savedPlayers();
    if (source !== 'unfinished' || !players.length) return;
    untracked(() => {
      const ids = seats.playerIds();
      const saved = ids.map((playerId) => players.find((player) => player.id === playerId));
      if (ids.some((playerId, seat) => playerId && !saved[seat])) seats.playerIds.set(ids.map((_, seat) => saved[seat]?.id ?? null));
      const names = seats.names();
      if (saved.some((player, seat) => player && player.name !== names[seat])) {
        seats.names.set(names.map((name, seat) => saved[seat]?.name ?? name));
      }
    });
  });

  // A sheet opened while signed in may name saved players, so it must not follow a sign-out.
  const sheet = { url, id, read, hasChanges: () => ready() && owner === null && JSON.stringify(read()) !== initial };
  drafts.open(sheet);
  inject(DestroyRef).onDestroy(() => drafts.close(sheet));

  return {
    source,
    finish: () => {
      closed = true;
      unfinished.remove(id);
    },
    lost: () => lost,
  };
}
