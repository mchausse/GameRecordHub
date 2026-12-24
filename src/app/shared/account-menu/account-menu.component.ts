import { ChangeDetectionStrategy, Component, ElementRef, HostListener, ViewChild, inject, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

/** A dropdown in the desktop header. Phones show its content directly in the header menu. */
@Component({
  selector: 'app-account-menu',
  imports: [RouterLink, TranslatePipe],
  template: `
    <button #toggle class="toggle" type="button" aria-controls="account-menu" [attr.aria-expanded]="open()" (click)="open.set(!open())">
      {{ 'Account' | translate }} <span aria-hidden="true">▾</span>
    </button>
    <div id="account-menu" class="panel" [class.open]="open()">
      <span class="user-name">{{ auth.user()?.displayName || 'Player' }}</span>
      <a routerLink="/account" (click)="close()">{{ 'Manage account' | translate }}</a>
      <button class="sign-out" type="button" (click)="close(); auth.signOut()" [disabled]="auth.busy()">{{ 'Sign out' | translate }}</button>
    </div>
  `,
  styleUrl: './account-menu.component.scss',
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class AccountMenuComponent {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  @ViewChild('toggle') private toggle?: ElementRef<HTMLButtonElement>;
  readonly auth = inject(AuthService);
  readonly open = signal(false);
  /** Something was chosen, so the phone menu around it can close too. */
  readonly chosen = output<void>();

  close(): void {
    this.open.set(false);
    this.chosen.emit();
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (!this.open()) return;
    this.open.set(false);
    this.toggle?.nativeElement.focus();
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (event.target instanceof Node && !this.element.nativeElement.contains(event.target)) this.open.set(false);
  }
}
