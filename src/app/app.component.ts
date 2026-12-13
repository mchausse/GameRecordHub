import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { AuthService } from './core/auth/auth.service';
import { AdminAccessService } from './core/analytics/admin-access.service';
import { AnalyticsService } from './core/analytics/analytics.service';
import { LocaleSelectComponent } from './core/i18n/locale-select.component';
import { TranslatePipe } from './core/i18n/translate.pipe';
import { SeoService } from './core/seo/seo.service';

@Component({
  selector: 'app-root',
  imports: [LocaleSelectComponent, RouterLink, RouterLinkActive, RouterOutlet, TranslatePipe],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class AppComponent {
  private readonly router = inject(Router);
  readonly title = 'GameRecordHub';
  readonly auth = inject(AuthService);
  readonly admin = inject(AdminAccessService);
  private readonly analytics = inject(AnalyticsService);

  isLoginPage(): boolean {
    return this.router.url === '/login';
  }

  constructor() {
    inject(SeoService);
  }
}
