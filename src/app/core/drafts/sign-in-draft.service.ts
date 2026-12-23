import { DestroyRef, Injectable, inject } from '@angular/core';

import { AuthService } from '../auth/auth.service';

const STORAGE_KEY = 'game-record-hub-sign-in-draft';

/** A writable signal, or anything that reads and writes like one. */
export interface DraftField<T> {
  (): T;
  set(value: T): void;
}

interface StoredDraft {
  url: string;
  state: Record<string, unknown>;
}

interface OpenSheet {
  url: string;
  hasChanges: () => boolean;
  read: () => Record<string, unknown>;
}

/** Carries a signed-out visitor's score sheet through the login page. */
@Injectable({ providedIn: 'root' })
export class SignInDraftService {
  private openSheet: OpenSheet | null = null;
  /** The same draft in memory, for browsers whose storage is full or blocked. */
  private memory: string | null = null;

  open(sheet: OpenSheet): void {
    this.openSheet = sheet;
  }

  close(sheet: OpenSheet): void {
    if (this.openSheet === sheet) this.openSheet = null;
  }

  /** Stores the open sheet, if a signed-out visitor changed it. */
  save(): void {
    const sheet = this.openSheet;
    if (!sheet?.hasChanges()) return;
    this.memory = JSON.stringify({ url: sheet.url, state: sheet.read() });
    try {
      sessionStorage.setItem(STORAGE_KEY, this.memory);
    } catch (error) {
      console.error('Unable to keep the score sheet during sign-in.', error);
    }
  }

  returnUrl(): string | null {
    return this.stored()?.url ?? null;
  }

  /** Returns the stored state for a sheet once, then forgets it. */
  take(url: string): Record<string, unknown> | null {
    const draft = this.stored();
    if (draft?.url !== url) return null;
    this.memory = null;
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      console.error('Unable to clear the score sheet kept during sign-in.', error);
    }
    return draft.state;
  }

  private stored(): StoredDraft | null {
    try {
      const draft = JSON.parse(this.memory ?? sessionStorage.getItem(STORAGE_KEY) ?? 'null') as StoredDraft | null;
      return draft?.url && draft.state ? draft : null;
    } catch (error) {
      console.error('Unable to read the score sheet kept during sign-in.', error);
      return null;
    }
  }
}

/**
 * Keeps these fields when a signed-out visitor goes to sign in, and restores them
 * on return. Call it from a field initializer, after the fields it lists.
 * Returns whether a sheet was restored.
 */
export function keepThroughSignIn(url: string, fields: Record<string, DraftField<any>>): boolean {
  const drafts = inject(SignInDraftService);
  const auth = inject(AuthService);
  const read = () => Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, field()]));
  const initial = JSON.stringify(read());

  const state = drafts.take(url);
  if (state) {
    for (const [key, field] of Object.entries(fields)) {
      if (key in state) field.set(state[key]);
    }
  }

  // A sheet opened while signed in may name saved players, so it must not outlive a sign-out.
  let openedAsGuest = false;
  void auth.ready.then(() => { openedAsGuest = !auth.user(); });
  const sheet: OpenSheet = { url, read, hasChanges: () => openedAsGuest && JSON.stringify(read()) !== initial };
  drafts.open(sheet);
  inject(DestroyRef).onDestroy(() => drafts.close(sheet));
  return state !== null;
}
