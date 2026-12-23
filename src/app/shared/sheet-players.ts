import { Signal, WritableSignal } from '@angular/core';

import { I18nService } from '../core/i18n/i18n.service';
import { SavedPlayer } from '../core/players/player.models';

interface Sheet {
  auth: { ready: Promise<unknown>; user: Signal<unknown> };
  i18n: I18nService;
  savedPlayers: WritableSignal<SavedPlayer[]>;
  error: WritableSignal<string | null>;
}

/** Offers the saved players of someone signed in. The sheet still works with temporary names without them. */
export async function loadSavedPlayers(sheet: Sheet, players: { list(): Promise<SavedPlayer[]> }): Promise<void> {
  await sheet.auth.ready;
  if (!sheet.auth.user()) return;
  try {
    sheet.savedPlayers.set(await players.list());
  } catch (error) {
    console.error('Unable to load saved players.', error);
    sheet.error.set(sheet.i18n.translate('Unable to load saved players. Temporary names are still available.'));
  }
}

/** Why a game cannot be saved with these players, as a translation key, or null when it can. */
export function playersIssue(names: string[], playerIds: Array<string | null>): string | null {
  if (names.some((name) => !name || name.length > 50)) return 'Enter every player name before saving.';
  const savedIds = playerIds.filter((id) => id !== null);
  return new Set(savedIds).size === savedIds.length ? null : 'Select each saved player only once.';
}
