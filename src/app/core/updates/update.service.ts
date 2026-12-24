import { DestroyRef, DOCUMENT, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

const CHECK_INTERVAL = 5 * 60 * 1000;

/** The build names these files after their content, so new names mean a new version. */
function versionOf(html: string): string {
  return [...new Set(html.match(/\b(?:main|styles)-[A-Z0-9]+\.(?:js|css)/g) ?? [])]
    .sort((a, b) => a.localeCompare(b)).join();
}

/** Notices when a newer version was deployed while the app stayed open, as installed apps often do. */
@Injectable({ providedIn: 'root' })
export class UpdateService {
  private readonly document = inject(DOCUMENT);
  /** Empty in development, where files keep the same names. */
  private readonly current = versionOf([...this.document.querySelectorAll('script[src], link[href]')]
    .map((element) => element.outerHTML).join());
  private lastCheck = Date.now();
  readonly available = signal(false);

  constructor() {
    const onVisible = () => { if (this.document.visibilityState === 'visible') void this.checkIfDue(); };
    this.document.addEventListener('visibilitychange', onVisible);
    inject(DestroyRef).onDestroy(() => this.document.removeEventListener('visibilitychange', onVisible));
    inject(Router).events.pipe(filter((event) => event instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe(() => void this.checkIfDue());
  }

  async check(): Promise<boolean> {
    if (!this.current || this.available()) return this.available();
    this.lastCheck = Date.now();
    try {
      const response = await fetch('/', { cache: 'no-store' });
      const latest = response.ok ? versionOf(await response.text()) : '';
      if (latest && latest !== this.current) this.available.set(true);
    } catch {
      // Offline. The next check will tell.
    }
    return this.available();
  }

  /**
   * Opens a page that failed to load. A deployment removes the files of the previous
   * version, so its pages only open again from the new one.
   */
  async openLatest(url: string): Promise<void> {
    if (await this.check()) this.load(url);
  }

  reload(): void {
    this.document.location.reload();
  }

  /** Separate so tests can replace it: leaving the page would end them. */
  load(url: string): void {
    this.document.location.assign(url);
  }

  private async checkIfDue(): Promise<void> {
    if (Date.now() - this.lastCheck >= CHECK_INTERVAL) await this.check();
  }
}
