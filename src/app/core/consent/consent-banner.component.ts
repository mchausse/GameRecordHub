import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { TranslatePipe } from '../i18n/translate.pipe';
import { ConsentChoice, ConsentService } from './consent.service';

/** Does not block the page: nothing is collected while the question is open. */
@Component({
  selector: 'app-consent-banner',
  imports: [RouterLink, TranslatePipe],
  template: `
    <section aria-labelledby="consent-title" tabindex="-1">
      <h2 id="consent-title">{{ 'Allow statistics cookies?' | translate }}</h2>
      <p>{{ 'We would like to use Google Analytics cookies to count visits and see which games are used. They are optional: the app works the same without them.' | translate }}
        <a routerLink="/privacy">{{ 'Privacy policy' | translate }}</a></p>
      <div>
        <button type="button" (click)="choose('denied')">{{ 'Decline' | translate }}</button>
        <button type="button" (click)="choose('granted')">{{ 'Accept' | translate }}</button>
      </div>
    </section>
  `,
  styles: `
    section { position: fixed; z-index: 20; right: 16px; bottom: calc(16px + env(safe-area-inset-bottom)); left: 16px; max-width: 460px; max-height: calc(100vh - 32px); margin-left: auto; padding: 20px; overflow: auto; border: 1px solid var(--line-strong); border-radius: 16px; background: var(--surface); box-shadow: 0 16px 36px #22372d40; }
    h2 { margin: 0; font-size: 1.0625rem; }
    p { margin: 8px 0 0; color: var(--muted); font-size: .9375rem; line-height: 1.5; }
    a { color: var(--green); font-weight: 650; }
    div { display: flex; gap: 10px; margin-top: 16px; }
    /* Both answers look the same on purpose: consent has to be a free choice. */
    button { flex: 1; min-height: 48px; padding: 10px 16px; border: 1.5px solid var(--green); border-radius: 12px; background: var(--surface); color: var(--green); cursor: pointer; font-weight: 700; }
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class ConsentBannerComponent implements AfterViewInit {
  private readonly consent = inject(ConsentService);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);

  ngAfterViewInit(): void {
    // Only when asked for: taking the focus on arrival would interrupt the visitor.
    if (this.consent.reopened()) this.element.nativeElement.querySelector('section')?.focus();
  }

  choose(choice: ConsentChoice): void {
    const reopened = this.consent.reopened();
    this.consent.choose(choice);
    if (reopened) document.getElementById('cookie-settings')?.focus();
  }
}
