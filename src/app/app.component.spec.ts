import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { AdminAccessService } from './core/analytics/admin-access.service';
import { AppComponent } from './app.component';
import { appConfig } from './app.config';
import { AuthService } from './core/auth/auth.service';

@Component({
  template: '',
})
class TestRouteComponent {}

describe('AppComponent', () => {
  const isAdmin = signal(false);
  const authMock = {
    ready: Promise.resolve(),
    user: signal<{ displayName: string } | null>(null),
    initialized: signal(true),
    busy: signal(false),
    error: signal(null),
    signInWithGoogle: jasmine.createSpy('signInWithGoogle'),
    signOut: jasmine.createSpy('signOut'),
  };

  beforeEach(async () => {
    isAdmin.set(false);
    authMock.user.set(null);
    authMock.signOut.calls.reset();
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideRouter([{ path: 'login', component: TestRouteComponent }]),
        { provide: AuthService, useValue: authMock },
        { provide: AdminAccessService, useValue: { isAdmin } },
      ],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(AppComponent);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it(`should have the 'GameRecordHub' title`, () => {
    const fixture = TestBed.createComponent(AppComponent);
    expect(fixture.componentInstance.title).toEqual('GameRecordHub');
  });

  it('should render the app shell for guests', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.app-bar')).not.toBeNull();
    expect(compiled.querySelector('.sign-in-link')?.textContent).toContain('Sign in to save');
    expect(compiled.querySelector('app-locale-select')).not.toBeNull();
    expect(compiled.querySelectorAll('nav a').length).toBe(1);
  });

  it('renders the history and sign-out actions for a signed-in user', () => {
    authMock.user.set({ displayName: 'Test Player' });
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const signOut = compiled.querySelector<HTMLButtonElement>('.account button');

    expect(compiled.querySelectorAll('nav a').length).toBe(3);
    expect(compiled.querySelector('.app-bar')?.classList).toContain('authenticated');
    expect(signOut?.textContent).toContain('Sign out');
    signOut?.click();
    expect(authMock.signOut).toHaveBeenCalled();
  });

  it('only shows admin navigation when the admin claim is present', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('a[href="/admin"]')).toBeNull();
    isAdmin.set(true);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('a[href="/admin"]')).not.toBeNull();
  });

  it('hides the application shell on the login page', async () => {
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/login');
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.isLoginPage()).toBeTrue();
    expect((fixture.nativeElement as HTMLElement).querySelector('.app-bar')).toBeNull();
  });

  it('provides the application configuration', () => {
    expect(appConfig.providers.length).toBeGreaterThan(0);
  });
});
