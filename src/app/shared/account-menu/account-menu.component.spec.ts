import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { AccountMenuComponent } from './account-menu.component';

describe('AccountMenuComponent', () => {
  const signOut = jasmine.createSpy('signOut');
  let fixture: ComponentFixture<AccountMenuComponent>;
  let element: HTMLElement;
  let toggle: HTMLButtonElement;

  beforeEach(() => {
    signOut.calls.reset();
    TestBed.configureTestingModule({
      imports: [AccountMenuComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { user: signal({ displayName: 'Ada' }), busy: signal(false), signOut } },
      ],
    });
    fixture = TestBed.createComponent(AccountMenuComponent);
    element = fixture.nativeElement;
    document.body.appendChild(element);
    fixture.detectChanges();
    toggle = element.querySelector('.toggle')!;
  });

  function click(target: HTMLElement): void {
    target.click();
    fixture.detectChanges();
  }

  const isOpen = () => element.querySelector('.panel')!.classList.contains('open');

  it('opens and closes from its button', () => {
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    click(toggle);
    expect(isOpen()).toBeTrue();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(element.querySelector('.panel')!.textContent).toContain('Ada');
    expect(element.querySelector('.panel a')!.getAttribute('href')).toBe('/account');
    click(toggle);
    expect(isOpen()).toBeFalse();
  });

  it('signs out, closes and tells the menu around it', () => {
    const chosen = jasmine.createSpy('chosen');
    fixture.componentInstance.chosen.subscribe(chosen);
    click(toggle);
    click(element.querySelector('.sign-out')!);
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(chosen).toHaveBeenCalledTimes(1);
    expect(isOpen()).toBeFalse();
  });

  it('closes on an outside click but not on one inside', () => {
    click(toggle);
    click(element.querySelector('.user-name')!);
    expect(isOpen()).toBeTrue();
    click(document.body);
    expect(isOpen()).toBeFalse();
  });

  it('closes with Escape and restores the focus, only when open', () => {
    const escape = () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      fixture.detectChanges();
    };
    escape();
    expect(document.activeElement).not.toBe(toggle);
    click(toggle);
    escape();
    expect(isOpen()).toBeFalse();
    expect(document.activeElement).toBe(toggle);
  });
});
