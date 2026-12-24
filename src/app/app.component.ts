import { Component, ElementRef, HostListener, ViewChild, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';

import { AuthService } from './core/auth/auth.service';
import { AdminAccessService } from './core/analytics/admin-access.service';
import { AnalyticsService } from './core/analytics/analytics.service';
import { ConsentBannerComponent } from './core/consent/consent-banner.component';
import { ConsentService } from './core/consent/consent.service';
import { CookieSettingsComponent } from './core/consent/cookie-settings.component';
import { LocaleSelectComponent } from './core/i18n/locale-select.component';
import { TranslatePipe } from './core/i18n/translate.pipe';
import { UpdateBannerComponent } from './core/updates/update-banner.component';
import { UpdateService } from './core/updates/update.service';
import { AccountMenuComponent } from './shared/account-menu/account-menu.component';
import { SeoService } from './core/seo/seo.service';

@Component({
  selector: 'app-root',
  imports: [AccountMenuComponent, ConsentBannerComponent, CookieSettingsComponent, LocaleSelectComponent, RouterLink, RouterLinkActive, RouterOutlet, TranslatePipe, UpdateBannerComponent],
  templateUrl: './app.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './app.component.scss',
})
export class AppComponent {
  private readonly router = inject(Router);
  readonly title = 'GameRecordHub';
  readonly auth = inject(AuthService);
  readonly admin = inject(AdminAccessService);
  readonly consent = inject(ConsentService);
  readonly updates = inject(UpdateService);
  private readonly analytics = inject(AnalyticsService);
  private readonly element = inject(ElementRef<HTMLElement>);
  @ViewChild('menuButton') private menuButton?: ElementRef<HTMLButtonElement>;
  readonly menuOpen = signal(false);

  closeMenu(): void {
    this.menuOpen.set(false);
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (!this.menuOpen()) return;
    this.closeMenu();
    this.menuButton?.nativeElement.focus();
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.menuOpen() && event.target instanceof Node
      && !this.element.nativeElement.querySelector('.app-bar')?.contains(event.target)) {
      this.closeMenu();
    }
  }

  @HostListener('window:resize')
  onResize(): void {
    if (window.innerWidth > 650) this.closeMenu();
  }

  isLoginPage(): boolean {
    return this.router.url === '/login';
  }

  readonly year = new Date().getFullYear();

  /** Phones hide the bottom navigation here, to leave more room for the scores. */
  isScoreSheet(): boolean {
    return this.router.url.startsWith('/games/');
  }

  constructor() {
    inject(SeoService);
    this.router.events.pipe(filter((event) => event instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe(() => this.closeMenu());
  }
}
