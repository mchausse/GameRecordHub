import { ApplicationConfig, inject, provideAppInitializer, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, withNavigationErrorHandler } from '@angular/router';

import { routes } from './app.routes';
import { I18nService } from './core/i18n/i18n.service';
import { UpdateService } from './core/updates/update.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes, withNavigationErrorHandler(({ url }) => { void inject(UpdateService).openLatest(url); })),
    provideAppInitializer(() => inject(I18nService).loadInitialLocale()),
  ]
};
