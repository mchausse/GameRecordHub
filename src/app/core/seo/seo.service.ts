import { DOCUMENT, Injectable, effect, inject, signal } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

import { environment } from '../../../environments/environment';
import { I18nService } from '../i18n/i18n.service';
import seo from './pages.json';

@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly document = inject(DOCUMENT);
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  private readonly path = signal(this.router.url);

  constructor() {
    this.router.events.pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((event) => this.path.set(event.urlAfterRedirects));
    effect(() => this.update(this.path()));
  }

  private update(url: string): void {
    let path = url.split(/[?#]/)[0] || '/';
    while (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1);
    const page = seo.pages.find((entry) => entry.path === (path === '/' ? '/games' : path));
    const content = page ?? seo.pages[0];
    const title = this.i18n.translate(content.title);
    const description = this.i18n.translate(content.description);
    const indexable = !!page && !environment.qa;
    this.title.setTitle(title);
    this.meta.updateTag({ name: 'description', content: description });
    this.meta.updateTag({ name: 'robots', content: indexable ? 'index, follow' : 'noindex, nofollow' });
    this.meta.updateTag({ property: 'og:type', content: 'website' });
    this.meta.updateTag({ property: 'og:site_name', content: 'GameRecordHub' });
    this.meta.updateTag({ property: 'og:title', content: title });
    this.meta.updateTag({ property: 'og:description', content: description });
    this.meta.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
    this.meta.updateTag({ name: 'twitter:title', content: title });
    this.meta.updateTag({ name: 'twitter:description', content: description });
    const canonical = this.document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!page || environment.qa) {
      canonical?.remove();
      this.meta.removeTag('property="og:url"');
      return;
    }
    const target = seo.origin + page.path;
    const link = canonical ?? this.document.createElement('link');
    link.rel = 'canonical';
    link.href = target;
    if (!canonical) this.document.head.appendChild(link);
    this.meta.updateTag({ property: 'og:url', content: target });
  }
}
