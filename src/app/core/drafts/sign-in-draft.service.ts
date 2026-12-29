import { Injectable } from '@angular/core';

const STORAGE_KEY = 'game-record-hub-sign-in-draft';

interface StoredDraft {
  url: string;
  /** The unfinished game this sheet is kept as, so signing in does not make a second one. */
  id?: string;
  state: Record<string, unknown>;
}

interface OpenSheet {
  url: string;
  id: string;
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
    this.memory = JSON.stringify({ url: sheet.url, id: sheet.id, state: sheet.read() });
    try {
      sessionStorage.setItem(STORAGE_KEY, this.memory);
    } catch (error) {
      console.error('Unable to keep the score sheet during sign-in.', error);
    }
  }

  returnUrl(): string | null {
    return this.stored()?.url ?? null;
  }

  /** Returns the stored sheet once, then forgets it. */
  take(url: string): StoredDraft | null {
    const draft = this.stored();
    if (draft?.url !== url) return null;
    this.memory = null;
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      console.error('Unable to clear the score sheet kept during sign-in.', error);
    }
    return draft;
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
