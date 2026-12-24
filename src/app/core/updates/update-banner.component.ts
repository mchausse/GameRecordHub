import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { TranslatePipe } from '../i18n/translate.pipe';
import { UpdateService } from './update.service';

@Component({
  selector: 'app-update-banner',
  imports: [TranslatePipe],
  template: `
    <p>{{ 'A new version is available.' | translate }}</p>
    <button type="button" (click)="updates.reload()">{{ 'Refresh' | translate }}</button>
  `,
  styles: `
    :host { position: fixed; z-index: 9; right: 16px; bottom: calc(16px + env(safe-area-inset-bottom)); left: 16px; display: flex; align-items: center; justify-content: space-between; gap: 16px; max-width: 460px; margin-left: auto; padding: 12px 12px 12px 20px; border: 1px solid var(--line-strong); border-radius: 16px; background: var(--surface); box-shadow: 0 16px 36px #22372d40; }
    p { margin: 0; font-size: .9375rem; line-height: 1.4; }
    button { flex: none; min-height: 44px; padding: 8px 18px; border: 0; border-radius: 12px; background: var(--green); color: #fff; cursor: pointer; font-weight: 700; }
    /* Above the bottom navigation. */
    @media (max-width: 650px) { :host { bottom: calc(72px + env(safe-area-inset-bottom)); } }
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class UpdateBannerComponent {
  readonly updates = inject(UpdateService);
}
