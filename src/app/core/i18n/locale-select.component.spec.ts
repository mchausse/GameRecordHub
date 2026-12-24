import { TestBed } from '@angular/core/testing';

import { LocaleSelectComponent } from './locale-select.component';
import { I18nService } from './i18n.service';

describe('LocaleSelectComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [LocaleSelectComponent] }).compileComponents();
  });

  afterEach(() => localStorage.removeItem('game-record-hub-locale'));

  it('changes and persists the selected locale', async () => {
    localStorage.removeItem('game-record-hub-locale');
    const fixture = TestBed.createComponent(LocaleSelectComponent);
    fixture.detectChanges();
    const select = fixture.nativeElement.querySelector('select') as HTMLSelectElement;
    select.value = 'de';

    await fixture.componentInstance.selectLocale({ target: select } as unknown as Event);
    fixture.detectChanges();

    expect(TestBed.inject(I18nService).locale()).toBe('de');
    expect(localStorage.getItem('game-record-hub-locale')).toBe('de');
    expect(select.getAttribute('aria-label')).toBe('Sprache');
  });

  it('shows the current language again when the new one fails to load', async () => {
    localStorage.removeItem('game-record-hub-locale');
    const fixture = TestBed.createComponent(LocaleSelectComponent);
    fixture.detectChanges();
    const select = fixture.nativeElement.querySelector('select') as HTMLSelectElement;
    spyOn(console, 'error');
    spyOn(TestBed.inject(I18nService).loaders, 'de').and.rejectWith(new Error('offline'));
    select.value = 'de';
    await fixture.componentInstance.selectLocale({ target: select } as unknown as Event);
    fixture.detectChanges();
    expect(select.value).toBe('en-US');
  });

  for (const locale of ['en-US', 'fr-CA', 'de']) {
    it(`initially shows the active locale ${locale}`, () => {
      localStorage.setItem('game-record-hub-locale', locale);
      const fixture = TestBed.createComponent(LocaleSelectComponent);
      fixture.detectChanges();
      const select = fixture.nativeElement.querySelector('select') as HTMLSelectElement;

      expect(select.value).toBe(locale);
    });
  }
});
