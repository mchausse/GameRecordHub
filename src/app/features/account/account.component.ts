import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/auth/auth.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { AccountService } from './account.service';
import { DataExportService, EXPORT_LIMIT, fileApi } from './data-export.service';

const EXPORT_REUSE = 300_000;

/** Open to guests: app stores link here to explain how to delete an account. */
@Component({
  selector: 'app-account',
  imports: [RouterLink, TranslatePipe],
  templateUrl: './account.component.html',
  styleUrl: './account.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class AccountComponent {
  private readonly account = inject(AccountService);
  readonly data = inject(DataExportService);
  readonly auth = inject(AuthService);
  readonly qa = environment.qa;
  readonly confirming = signal(false);
  readonly deleting = signal(false);
  readonly deleted = signal(false);
  readonly error = signal(false);
  readonly exporting = signal(false);
  /** The finished file, kept until the page is left. */
  readonly file = signal<{ url: string; name: string; at: number; uid: string } | null>(null);
  readonly exportError = signal<string | null>(null);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.releaseFile());
    // Never offer one person's data to the next one who signs in on this page.
    effect(() => {
      const file = this.file();
      if (file && file.uid !== this.auth.user()?.uid) this.releaseFile();
    });
  }

  private releaseFile(): void {
    const file = this.file();
    if (file) fileApi.release(file.url);
    this.file.set(null);
  }

  async export(): Promise<void> {
    const uid = this.auth.user()?.uid;
    if (this.exporting() || !uid) return;
    const recent = this.file();
    // Pressing again right away saves the same file: an export reads the whole history.
    if (recent?.uid === uid && Date.now() - recent.at < EXPORT_REUSE) return fileApi.save(recent.url, recent.name);
    this.exportError.set(null);
    this.releaseFile();
    this.exporting.set(true);
    try {
      const data = await this.data.export();
      if (this.auth.user()?.uid !== uid) return;
      const file = {
        url: fileApi.create(JSON.stringify(data, null, 2)),
        at: Date.now(),
        uid,
        name: `gamerecordhub-${new Date().toISOString().slice(0, 10)}.json`,
      };
      this.file.set(file);
      fileApi.save(file.url, file.name);
    } catch (error) {
      console.error('Unable to export the saved data.', error);
      const exhausted = (error as { code?: string } | null)?.code === 'resource-exhausted';
      this.exportError.set(exhausted ? 'The database has reached its limit for now. Please try again tomorrow.'
        : error instanceof Error && error.message === EXPORT_LIMIT ? EXPORT_LIMIT
        : 'Unable to prepare your data. Check your connection and try again.');
    } finally {
      this.exporting.set(false);
    }
  }

  async delete(): Promise<void> {
    if (this.deleting()) return;
    this.error.set(false);
    this.deleting.set(true);
    try {
      await this.account.delete();
      this.deleted.set(true);
    } catch (error) {
      console.error('Unable to delete the account.', error);
      this.error.set(true);
    } finally {
      this.deleting.set(false);
    }
  }
}
