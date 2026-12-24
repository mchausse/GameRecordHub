import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { TranslatePipe } from '../i18n/translate.pipe';
import { ConsentService } from './consent.service';

/** The footer link that reopens the cookie question. */
@Component({
  selector: 'app-cookie-settings',
  imports: [TranslatePipe],
  template: `<button id="cookie-settings" type="button" (click)="consent.reopen()">{{ 'Cookie settings' | translate }}</button>`,
  styles: `
    button { min-height: 44px; padding: 0; border: 0; background: none; color: #fff; cursor: pointer; font-size: .9375rem; font-weight: 600; }
    button:hover { text-decoration: underline; text-underline-offset: 4px; }
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class CookieSettingsComponent {
  readonly consent = inject(ConsentService);
}
