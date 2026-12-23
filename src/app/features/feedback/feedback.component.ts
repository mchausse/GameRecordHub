import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/auth/auth.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { FeedbackService, FeedbackType } from './feedback.service';

@Component({
  selector: 'app-feedback',
  imports: [FormsModule, RouterLink, TranslatePipe],
  templateUrl: './feedback.component.html',
  styleUrl: './feedback.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class FeedbackComponent {
  private readonly feedback = inject(FeedbackService);
  readonly qa = environment.qa;
  readonly type = signal<FeedbackType>('question');
  readonly message = signal('');
  readonly email = signal(inject(AuthService).user()?.email ?? '');
  readonly website = signal('');
  readonly sending = signal(false);
  readonly sent = signal(false);
  readonly error = signal<string | null>(null);

  async send(form: NgForm): Promise<void> {
    if (this.sending()) return;
    this.error.set(null);
    if (!this.message().trim()) return this.error.set('Enter a message.');
    if (form.invalid) return this.error.set('Enter a valid email address or leave it empty.');
    this.sending.set(true);
    try {
      await this.feedback.send({
        type: this.type(), message: this.message().trim(), email: this.email().trim(), website: this.website(),
      });
      this.message.set('');
      this.sent.set(true);
    } catch (error) {
      console.error('Unable to send feedback.', error);
      const limited = (error as { code?: string } | null)?.code === 'functions/resource-exhausted';
      this.error.set(limited ? 'Too many messages were sent. Please try again later.' : 'Unable to send your message. Please try again.');
    } finally {
      this.sending.set(false);
    }
  }
}
