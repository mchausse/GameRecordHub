import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { I18nService, SupportedLocale } from '../../core/i18n/i18n.service';
import { PrivacyComponent } from './privacy.component';
import { PRIVACY_POLICY } from './privacy.content';

describe('PrivacyComponent', () => {
  it('shows the whole policy in every language', () => {
    const locale = signal<SupportedLocale>('en-US');
    TestBed.configureTestingModule({
      imports: [PrivacyComponent],
      providers: [
        provideRouter([]),
        { provide: I18nService, useValue: { locale, translate: (key: string) => key, formatDate: () => '' } },
      ],
    });
    const fixture = TestBed.createComponent(PrivacyComponent);
    for (const [value, language] of [['en-CA', 'en'], ['fr-CA', 'fr'], ['fr-FR', 'fr'], ['es', 'es'], ['de', 'de']] as const) {
      locale.set(value);
      fixture.detectChanges();
      const element: HTMLElement = fixture.nativeElement;
      expect(Array.from(element.querySelectorAll('h2'), (title) => title.textContent))
        .withContext(value).toEqual(PRIVACY_POLICY[language].map(({ title }) => title));
      expect(element.querySelector('a[href="/account"]')).not.toBeNull();
    }
  });

  it('has the same sections and paragraphs in every language', () => {
    const shape = PRIVACY_POLICY.en.map(({ text }) => text.length);
    for (const policy of Object.values(PRIVACY_POLICY)) expect(policy.map(({ text }) => text.length)).toEqual(shape);
  });
});
