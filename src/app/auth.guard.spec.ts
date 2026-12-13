import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, UrlTree } from '@angular/router';

import { adminGuard, authGuard, guestGuard } from './auth.guard';
import { AdminAccessService } from './core/analytics/admin-access.service';
import { AuthService } from './core/auth/auth.service';

describe('route guards', () => {
  const user = signal<{ uid: string } | null>(null);
  let router: jasmine.SpyObj<Router>;
  let adminAccess: jasmine.SpyObj<AdminAccessService>;

  beforeEach(() => {
    user.set(null);
    router = jasmine.createSpyObj<Router>('Router', ['createUrlTree']);
    router.createUrlTree.and.callFake((commands) => ({ commands } as unknown as UrlTree));
    adminAccess = jasmine.createSpyObj<AdminAccessService>('AdminAccessService', ['check']);
    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: router },
        { provide: AdminAccessService, useValue: adminAccess },
        {
          provide: AuthService,
          useValue: { ready: Promise.resolve(), user: user.asReadonly() },
        },
      ],
    });
  });

  it('redirects signed-out users away from protected routes', async () => {
    const result = await TestBed.runInInjectionContext(() => authGuard({} as never, {} as never));
    expect(result).toEqual({ commands: ['/login'] } as unknown as UrlTree);
  });

  it('allows signed-in users into protected routes', async () => {
    user.set({ uid: 'user-1' });
    const result = await TestBed.runInInjectionContext(() => authGuard({} as never, {} as never));
    expect(result).toBeTrue();
  });

  it('redirects signed-in guests away from login', async () => {
    user.set({ uid: 'user-1' });
    const result = await TestBed.runInInjectionContext(() => guestGuard({} as never, {} as never));
    expect(result).toEqual({ commands: ['/games'] } as unknown as UrlTree);
  });

  it('allows signed-out guests into login', async () => {
    const result = await TestBed.runInInjectionContext(() => guestGuard({} as never, {} as never));
    expect(result).toBeTrue();
  });

  it('only allows users with admin access into the admin route', async () => {
    adminAccess.check.and.resolveTo(false);
    const denied = await TestBed.runInInjectionContext(() => adminGuard({} as never, {} as never));
    expect(router.createUrlTree).toHaveBeenCalledWith(['/games']);
    expect(denied).toBe(router.createUrlTree.calls.mostRecent().returnValue);

    adminAccess.check.and.resolveTo(true);
    const allowed = await TestBed.runInInjectionContext(() => adminGuard({} as never, {} as never));
    expect(allowed).toBeTrue();
  });
});
