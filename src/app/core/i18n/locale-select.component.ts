import { Component, inject, ChangeDetectionStrategy } from '@angular/core';

import { I18nService } from './i18n.service';
import { TranslatePipe } from './translate.pipe';

@Component({
  selector: 'app-locale-select',
  imports: [TranslatePipe],
  template: `
    <label class="locale-select">
      <span class="sr-only">{{ 'Language' | translate }}</span>
      <select
        (change)="selectLocale($event)"
        [attr.aria-label]="'Language' | translate">
        @for (option of i18n.options; track option.value) {
          <option [value]="option.value" [selected]="option.value === i18n.locale()">{{ option.label }}</option>
        }
      </select>
    </label>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: [`
    :host { display: block; }
    select { max-width: 165px; padding: 7px 9px; border: 1px solid var(--line-strong); border-radius: 9px; background: var(--surface); color: var(--ink); cursor: pointer; font: inherit; font-size: .78rem; }
    .sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
    @media (max-width: 650px) {
      select { width: 200px; max-width: 100%; min-height: 40px; }
    }
  `],
})
export class LocaleSelectComponent {
  readonly i18n = inject(I18nService);

  async selectLocale(event: Event): Promise<void> {
    const select = event.target as HTMLSelectElement;
    if (!await this.i18n.setLocale(select.value)) select.value = this.i18n.locale();
  }
}
