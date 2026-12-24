import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { PRIVACY_POLICY, PRIVACY_UPDATED } from './privacy.content';

@Component({
  selector: 'app-privacy',
  imports: [RouterLink, TranslatePipe],
  template: `
    <article>
      <h1>{{ 'Privacy policy' | translate }}</h1>
      <p>{{ 'Last updated: {{date}}' | translate: { date: updated() } }}</p>
      @for (section of sections(); track section.title) {
        <h2>{{ section.title }}</h2>
        @for (text of section.text; track text) { <p>{{ text }}</p> }
      }
      <nav [attr.aria-label]="'Privacy policy' | translate">
        <a routerLink="/account">{{ 'Manage account' | translate }}</a>
        <a routerLink="/feedback">{{ 'Send feedback' | translate }}</a>
      </nav>
    </article>
  `,
  styles: `
    article { max-width: 680px; }
    h1 { margin: 0; font: 750 clamp(2rem, 5vw, 2.75rem)/1.05 var(--display); letter-spacing: -.025em; }
    h2 { margin: 32px 0 0; font-size: 1.25rem; }
    p { margin: 12px 0 0; color: var(--muted); line-height: 1.6; }
    nav { display: flex; flex-wrap: wrap; gap: 0 24px; margin-top: 28px; }
    a { display: flex; align-items: center; min-height: 44px; color: var(--green); font-weight: 650; }
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class PrivacyComponent {
  private readonly i18n = inject(I18nService);
  readonly updated = computed(() => this.i18n.formatDate(PRIVACY_UPDATED));
  readonly sections = computed(() => {
    const language = this.i18n.locale().slice(0, 2);
    return PRIVACY_POLICY[language as keyof typeof PRIVACY_POLICY];
  });
}
