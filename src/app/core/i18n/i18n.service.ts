import { Injectable, signal } from '@angular/core';
import { ENGLISH } from './translations/en';
import { TranslationDictionary, TranslationKey } from './translations/types';

export type SupportedLocale = 'en-CA' | 'en-US' | 'en-GB' | 'fr-CA' | 'fr-FR' | 'es' | 'de';

export const LOCALE_OPTIONS: ReadonlyArray<{ value: SupportedLocale; label: string }> = [
  { value: 'en-CA', label: 'English (Canada)' },
  { value: 'en-US', label: 'English (United States)' },
  { value: 'en-GB', label: 'English (UK)' },
  { value: 'fr-CA', label: 'Français (Canada)' },
  { value: 'fr-FR', label: 'Français (France)' },
  { value: 'es', label: 'Español' },
  { value: 'de', label: 'Deutsch' },
];

@Injectable({ providedIn: 'root' })
export class I18nService {
  readonly locale = signal<SupportedLocale>(this.initialLocale());
  readonly options = LOCALE_OPTIONS;
  /** Every language but English is downloaded when it is first used, to keep the startup bundle small. */
  readonly loaders: Record<string, () => Promise<TranslationDictionary>> = {
    fr: () => import('./translations/fr').then(({ FR }) => FR),
    es: () => import('./translations/es').then(({ ES }) => ES),
    de: () => import('./translations/de').then(({ DE }) => DE),
  };
  private readonly dictionaries = new Map<string, TranslationDictionary>([['en', ENGLISH]]);
  private requested = this.locale();

  /** Loads the saved language before the app starts. The app starts in English when that fails. */
  async loadInitialLocale(): Promise<void> {
    await this.load(this.locale());
  }

  /** Switches once the language is loaded. Returns false, and keeps the current one, when that fails. */
  async setLocale(locale: string): Promise<boolean> {
    const normalized = this.normalizeLocale(locale);
    this.requested = normalized;
    const loaded = await this.load(normalized);
    // Another language was chosen in the meantime.
    if (this.requested !== normalized) return true;
    if (!loaded) return false;
    this.locale.set(normalized);
    localStorage.setItem('game-record-hub-locale', normalized);
    document.documentElement.lang = normalized;
    return true;
  }

  translate(key: string, params: Record<string, string | number> = {}): string {
    const dictionary = this.dictionaries.get(this.language(this.locale()));
    let value = dictionary?.[key as TranslationKey] ?? ENGLISH[key as TranslationKey] ?? key;
    for (const [name, replacement] of Object.entries(params)) {
      value = value.replaceAll(`{{${name}}}`, String(replacement));
    }
    return value;
  }

  errorMessage(error: unknown, fallback: string): string {
    console.error(fallback, error);
    const message = error instanceof Error && Object.hasOwn(ENGLISH, error.message)
      ? error.message : fallback;
    return this.translate(message);
  }

  formatDate(value: Date): string {
    return new Intl.DateTimeFormat(this.locale(), { dateStyle: 'medium' }).format(value);
  }

  formatDateTime(value: Date): string {
    return new Intl.DateTimeFormat(this.locale(), { dateStyle: 'medium', timeStyle: 'short' }).format(value);
  }

  private language(locale: SupportedLocale): string {
    return locale.slice(0, 2);
  }

  private async load(locale: SupportedLocale): Promise<boolean> {
    const language = this.language(locale);
    if (this.dictionaries.has(language)) return true;
    try {
      this.dictionaries.set(language, await this.loaders[language]());
      return true;
    } catch (error) {
      console.error('Unable to load this language.', error);
      return false;
    }
  }

  private initialLocale(): SupportedLocale {
    const saved = localStorage.getItem('game-record-hub-locale');
    const locale = this.normalizeLocale(saved ?? 'en-US');
    document.documentElement.lang = locale;
    return locale;
  }

  private normalizeLocale(locale: string): SupportedLocale {
    const normalized = locale.replace('_', '-').toLowerCase();
    if (normalized === 'en-ca') return 'en-CA';
    if (normalized === 'en-gb' || normalized === 'en-uk') return 'en-GB';
    if (normalized.startsWith('fr-ca')) return 'fr-CA';
    if (normalized.startsWith('fr')) return 'fr-FR';
    if (normalized.startsWith('es')) return 'es';
    if (normalized.startsWith('de')) return 'de';
    return 'en-US';
  }
}
