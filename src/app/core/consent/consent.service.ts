import { DOCUMENT, DestroyRef, Injectable, computed, inject, signal } from '@angular/core';

export const CONSENT_KEY = 'game-record-hub-consent';
/** Asks again after about six months, whatever the answer was. */
export const CONSENT_LIFETIME = 180 * 86_400_000;

export type ConsentChoice = 'granted' | 'denied';

function parse(stored: string | null): ConsentChoice | null {
  try {
    const { analytics, at } = JSON.parse(stored ?? 'null') ?? {};
    const age = Date.now() - at;
    return (analytics === 'granted' || analytics === 'denied') && age >= 0 && age < CONSENT_LIFETIME ? analytics : null;
  } catch {
    return null;
  }
}

/** Whether this browser agreed to statistics cookies. Until it answers, the answer is no. */
@Injectable({ providedIn: 'root' })
export class ConsentService {
  private readonly document = inject(DOCUMENT);
  private readonly _choice = signal<ConsentChoice | null>(this.read());
  private readonly _reopened = signal(false);
  readonly choice = this._choice.asReadonly();
  /** True when the visitor came back to change their answer. */
  readonly reopened = this._reopened.asReadonly();
  readonly asking = computed(() => this._choice() === null || this._reopened());

  constructor() {
    // An answer given in one tab applies to the others too.
    const sync = (event: StorageEvent) => {
      if (event.key === CONSENT_KEY || event.key === null) this.apply(this.read());
    };
    addEventListener('storage', sync);
    inject(DestroyRef).onDestroy(() => removeEventListener('storage', sync));
    if (this._choice() !== 'granted') this.clearCookies();
  }

  reopen(): void {
    this._reopened.set(true);
  }

  choose(choice: ConsentChoice): void {
    try {
      localStorage.setItem(CONSENT_KEY, JSON.stringify({ analytics: choice, at: Date.now() }));
    } catch (error) {
      // The answer still applies until the page is closed.
      console.error('Unable to remember the cookie choice.', error);
    }
    this.apply(choice);
  }

  /** Google Analytics sets its cookies on the widest domain it can. */
  clearCookies(): void {
    const labels = location.hostname.split('.');
    const domains = ['', ...labels.map((_, index) => `; domain=${labels.slice(index).join('.')}`)];
    for (const cookie of this.document.cookie.split(';')) {
      const name = cookie.split('=')[0].trim();
      if (!/^_ga(_|$)/.test(name)) continue;
      for (const domain of domains) this.document.cookie = `${name}=; path=/; max-age=0${domain}`;
    }
  }

  private apply(choice: ConsentChoice | null): void {
    this._choice.set(choice);
    this._reopened.set(false);
  }

  private read(): ConsentChoice | null {
    try {
      return parse(localStorage.getItem(CONSENT_KEY));
    } catch {
      return null;
    }
  }
}
