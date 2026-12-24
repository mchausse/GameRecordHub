import { TestBed } from '@angular/core/testing';

import { REALM_CARDS, SUITS } from '../../features/fantasy-realms/fantasy-realms.models';
import { ROUND_SHEETS } from '../../features/round-sheets/round-sheets.models';
import { SCORE_SHEETS } from '../../features/score-sheets/score-sheets.models';
import { CASCADIA_CALCULATOR, HARMONIES_CALCULATOR, SUSHI_GO_CALCULATOR } from '../../features/score-sheets/sheet-calculators';
import { I18nService, LOCALE_OPTIONS } from './i18n.service';
import { DE } from './translations/de';
import { ES } from './translations/es';
import { FR } from './translations/fr';

describe('I18nService', () => {
  beforeEach(() => {
    localStorage.removeItem('game-record-hub-locale');
    TestBed.resetTestingModule();
  });

  afterEach(() => localStorage.removeItem('game-record-hub-locale'));

  it('offers all seven requested locale variants', () => {
    expect(LOCALE_OPTIONS.map(({ value }) => value)).toEqual([
      'en-CA', 'en-US', 'en-GB', 'fr-CA', 'fr-FR', 'es', 'de',
    ]);
  });

  it('normalizes the user-provided UK spelling to en-GB', () => {
    const service = TestBed.inject(I18nService);
    service.setLocale('en-uk');
    expect(service.locale()).toBe('en-GB');
    expect(document.documentElement.lang).toBe('en-GB');
  });

  [
    ['fr-CA', 'Jeux'],
    ['fr-FR', 'Jeux'],
    ['es', 'Juegos'],
    ['de', 'Spiele'],
  ].forEach(([locale, translation]) => {
    it(`translates into ${locale}`, () => {
      const service = TestBed.inject(I18nService);
      service.setLocale(locale);
      expect(service.translate('Games')).toBe(translation);
    });
  });

  it('interpolates dynamic values and falls back to English', () => {
    const service = TestBed.inject(I18nService);
    service.setLocale('fr-FR');
    expect(service.translate('{{count}} players', { count: 4 })).toBe('4 joueurs');
    expect(service.translate('Unknown label')).toBe('Unknown label');
  });

  it('only displays known application errors and logs unexpected technical details', () => {
    const service = TestBed.inject(I18nService);
    spyOn(console, 'error');
    const technicalError = new Error('Firebase: storage unavailable');
    expect(service.errorMessage(technicalError, 'Unable to save this game.')).toBe('Unable to save this game.');
    expect(console.error).toHaveBeenCalledWith('Unable to save this game.', technicalError);
    service.setLocale('fr-CA');
    expect(service.errorMessage(new Error('Enter a player name.'), 'Unable to create this player. Please try again.'))
      .toBe('Saisissez un nom de joueur.');
  });

  it('translates everything the score sheets show', () => {
    const labels = [
      ...Object.values(SCORE_SHEETS).flatMap(({ fields, note, calculator }) => [note, ...fields.map(({ label }) => label),
        ...(calculator?.choices ?? []).flatMap(({ label, options }) => [label, ...options.filter((option) => option.length > 1)])]),
      ...Object.values(ROUND_SHEETS).map(({ note }) => note),
      ...REALM_CARDS.map(({ name }) => name), ...SUITS,
      ...[0, 1, 2, 3].flatMap((card) => CASCADIA_CALCULATOR.groups([0, card, card, card, card, card]).flat().map(({ label }) => label)),
      ...[0, 1].flatMap((side) => HARMONIES_CALCULATOR.groups([side]).flat().map(({ label }) => label)),
      ...SUSHI_GO_CALCULATOR.groups([]).flat().map(({ label }) => label),
    ];
    for (const dictionary of [FR, ES, DE]) expect(labels.filter((label) => !(label in dictionary))).toEqual([]);
  });

  it('uses the selected regional locale for dates and persists it', () => {
    const service = TestBed.inject(I18nService);
    service.setLocale('de');
    const formatted = service.formatDate(new Date(2026, 0, 2));

    expect(formatted).toContain('02.01.2026');
    expect(localStorage.getItem('game-record-hub-locale')).toBe('de');
  });
});
