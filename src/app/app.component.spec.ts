import { Component, signal, ChangeDetectionStrategy } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { AdminAccessService } from './core/analytics/admin-access.service';
import { AppComponent } from './app.component';
import { appConfig } from './app.config';
import { AuthService } from './core/auth/auth.service';
import { ConsentService } from './core/consent/consent.service';
import { I18nService } from './core/i18n/i18n.service';
import { UpdateService } from './core/updates/update.service';

@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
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

  it('asks about cookies on every page until answered, and again from the footer', () => {
    const consent = TestBed.inject(ConsentService);
    spyOn(localStorage, 'setItem');
    const fixture = TestBed.createComponent(AppComponent);
    const root = fixture.nativeElement as HTMLElement;
    const banner = () => root.querySelector('app-consent-banner');
    consent.choose('denied');
    fixture.detectChanges();
    expect(banner()).toBeNull();
    root.querySelector<HTMLButtonElement>('#cookie-settings')!.click();
    fixture.detectChanges();
    expect(root.firstElementChild).toBe(banner());
    banner()!.querySelector('button')!.click();
    fixture.detectChanges();
    expect(banner()).toBeNull();
  });

  it('offers a new version, but never over a score sheet or the cookie question', () => {
    const consent = TestBed.inject(ConsentService);
    spyOn(localStorage, 'setItem');
    consent.choose('denied');
    const fixture = TestBed.createComponent(AppComponent);
    const banner = () => (fixture.nativeElement as HTMLElement).querySelector('app-update-banner');
    fixture.detectChanges();
    expect(banner()).toBeNull();
    TestBed.inject(UpdateService).available.set(true);
    fixture.detectChanges();
    expect(banner()).not.toBeNull();
    const url = spyOnProperty(TestBed.inject(Router), 'url').and.returnValue('/games/azul');
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    expect(banner()).toBeNull();
    url.and.returnValue('/games');
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    expect(banner()).not.toBeNull();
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
    expect(compiled.querySelectorAll('.app-bar nav a').length).toBe(1);
  });

  it('renders the logo decoratively inside the accessible home link', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const brand = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>('.app-bar .brand')!;
    const logo = brand.querySelector<HTMLImageElement>('img')!;

    expect(brand.textContent).toContain('GameRecordHub');
    expect(brand.getAttribute('href')).toBe('/games');
    expect(logo.getAttribute('src')).toBe('logo.svg');
    expect(logo.getAttribute('alt')).toBe('');
  });

  it('displays game rights and feedback without a beta disclaimer', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const footer = (fixture.nativeElement as HTMLElement).querySelector('footer')!;
    const link = footer.querySelector<HTMLAnchorElement>('nav a:last-child')!;

    expect(footer.textContent).toContain('Maxime Chaussé');
    expect(footer.textContent).toContain('independent, unofficial project');
    expect(footer.textContent).toContain('has not been paid');
    expect(footer.textContent).not.toContain('in beta');
    expect(footer.textContent).toContain(`© ${new Date().getFullYear()} GameRecordHub`);
    expect(link.getAttribute('href')).toBe('/feedback');
    expect(footer.querySelector('a[href="/privacy"]')).not.toBeNull();
    expect(footer.innerHTML).not.toMatch(/mailto:|@/);
  });

  it('translates footer notices when the language changes', async () => {
    const i18n = TestBed.inject(I18nService);
    const originalLocale = i18n.locale();
    const originalStorage = localStorage.getItem('game-record-hub-locale');
    const fixture = TestBed.createComponent(AppComponent);
    try {
      for (const [locale, heading] of [
        ['fr-CA', 'Envoyer un commentaire'],
        ['es', 'Enviar comentarios'],
        ['de', 'Feedback senden'],
      ]) {
        await i18n.setLocale(locale);
        fixture.detectChanges();
        expect((fixture.nativeElement as HTMLElement).querySelector('footer')?.textContent).toContain(heading);
      }
    } finally {
      await i18n.setLocale(originalLocale);
      if (originalStorage === null) localStorage.removeItem('game-record-hub-locale');
      else localStorage.setItem('game-record-hub-locale', originalStorage);
    }
  });

  it('renders the history and sign-out actions for a signed-in user', () => {
    authMock.user.set({ displayName: 'Test Player' });
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const signOut = compiled.querySelector<HTMLButtonElement>('.account .sign-out');

    expect(compiled.querySelectorAll('.app-bar nav a').length).toBe(3);
    expect(compiled.querySelector('.app-bar')?.classList).toContain('authenticated');
    expect(signOut?.textContent).toContain('Sign out');
    expect(compiled.querySelector('.account a[href="/account"]')?.textContent).toContain('Manage account');
    signOut?.click();
    expect(authMock.signOut).toHaveBeenCalled();
  });

  it('opens the mobile menu and closes it with Escape, restoring focus', () => {
    authMock.user.set({ displayName: 'Test Player' });
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const toggle = root.querySelector<HTMLButtonElement>('.menu-toggle')!;
    const menu = root.querySelector<HTMLElement>('#header-menu')!;
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.getAttribute('aria-label')).toBe('Open menu');
    toggle.click();
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(menu.classList).toContain('open');
    expect(menu.querySelector('.account .sign-out')?.textContent).toContain('Sign out');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(menu.classList).not.toContain('open');
  });

  it('closes the mobile menu on outside click and after signing out', () => {
    authMock.user.set({ displayName: 'Test Player' });
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const toggle = root.querySelector<HTMLButtonElement>('.menu-toggle')!;
    toggle.click();
    fixture.detectChanges();
    root.querySelector('main')!.click();
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    toggle.click();
    fixture.detectChanges();
    root.querySelector<HTMLButtonElement>('.account .sign-out')!.click();
    fixture.detectChanges();
    expect(authMock.signOut).toHaveBeenCalled();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });

  it('only shows admin navigation when the admin claim is present', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('a[href="/admin"]')).toBeNull();
    isAdmin.set(true);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('a[href="/admin"]')).not.toBeNull();
  });

  it('leaves the bottom navigation off score sheets', async () => {
    authMock.user.set({ displayName: 'Test Player' });
    const router = TestBed.inject(Router);
    const fixture = TestBed.createComponent(AppComponent);
    const root = fixture.nativeElement as HTMLElement;
    let current: string = '/games';
    spyOnProperty(router, 'url').and.callFake(() => current);
    for (const [url, sheet] of [['/games', false], ['/games/azul', true], ['/history', false]] as const) {
      current = url;
      fixture.detectChanges();
      expect(root.querySelector('.app-bar')!.classList.contains('on-sheet')).withContext(url).toBe(sheet);
      expect(root.querySelector('footer')!.classList.contains('above-nav')).withContext(url).toBe(!sheet);
    }
  });

  it('hides the application shell on the login page', async () => {
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/login');
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.isLoginPage()).toBeTrue();
    expect((fixture.nativeElement as HTMLElement).querySelector('.app-bar')).toBeNull();
    expect((fixture.nativeElement as HTMLElement).querySelector('footer nav a:last-child')?.getAttribute('href'))
      .toBe('/feedback');
  });

  it('provides the application configuration', () => {
    expect(appConfig.providers.length).toBeGreaterThan(0);
  });
});
