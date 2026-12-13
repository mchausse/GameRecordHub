import { signal } from '@angular/core';
import { fakeAsync, flushMicrotasks, TestBed } from '@angular/core/testing';

import { AuthService } from '../auth/auth.service';
import { adminAccessConfig, AdminAccessService } from './admin-access.service';

describe('AdminAccessService', () => {
  const user = signal<{ getIdTokenResult: () => Promise<{ claims: Record<string, unknown> }> } | null>(null);

  beforeEach(() => {
    user.set(null);
    spyOn(adminAccessConfig, 'enabled').and.returnValue(true);
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: { user, ready: Promise.resolve() } }],
    });
  });

  it('denies guests and users without a boolean admin claim', fakeAsync(() => {
    const service = TestBed.inject(AdminAccessService);
    let allowed = true;
    void service.check().then((result) => allowed = result);
    flushMicrotasks();
    expect(allowed).toBeFalse();
    user.set({ getIdTokenResult: async () => ({ claims: { admin: 'true' } }) });
    TestBed.flushEffects();
    flushMicrotasks();
    expect(service.isAdmin()).toBeFalse();
  }));

  it('shows admin access only while the claimed user is signed in', fakeAsync(() => {
    user.set({ getIdTokenResult: async () => ({ claims: { admin: true } }) });
    const service = TestBed.inject(AdminAccessService);
    TestBed.flushEffects();
    flushMicrotasks();
    expect(service.isAdmin()).toBeTrue();
    let allowed = false;
    void service.check().then((result) => allowed = result);
    flushMicrotasks();
    expect(allowed).toBeTrue();
    user.set(null);
    TestBed.flushEffects();
    expect(service.isAdmin()).toBeFalse();
  }));

  it('hides and denies admin access when analytics is disabled in QA', fakeAsync(() => {
    (adminAccessConfig.enabled as jasmine.Spy).and.returnValue(false);
    const getIdTokenResult = jasmine.createSpy('getIdTokenResult').and.resolveTo({ claims: { admin: true } });
    user.set({ getIdTokenResult });
    const service = TestBed.inject(AdminAccessService);
    let allowed = true;
    void service.check().then((result) => allowed = result);
    TestBed.flushEffects();
    flushMicrotasks();
    expect(service.isAdmin()).toBeFalse();
    expect(allowed).toBeFalse();
    expect(getIdTokenResult).not.toHaveBeenCalled();
  }));

  it('denies access and reports token errors', fakeAsync(() => {
    const error = new Error('Token unavailable');
    user.set({ getIdTokenResult: () => Promise.reject(error) });
    spyOn(console, 'error');
    const service = TestBed.inject(AdminAccessService);
    let allowed = true;
    void service.check().then(result => allowed = result);
    TestBed.flushEffects();
    flushMicrotasks();
    expect(service.isAdmin()).toBeFalse();
    expect(allowed).toBeFalse();
    expect(console.error).toHaveBeenCalledWith('Unable to check admin access.', error);
  }));

  it('does not restore access when a previous user token resolves after sign-out', fakeAsync(() => {
    let resolveToken!: (token: { claims: Record<string, unknown> }) => void;
    const token = new Promise<{ claims: Record<string, unknown> }>(resolve => resolveToken = resolve);
    user.set({ getIdTokenResult: () => token });
    const service = TestBed.inject(AdminAccessService);
    TestBed.flushEffects();
    user.set(null);
    TestBed.flushEffects();
    resolveToken({ claims: { admin: true } });
    flushMicrotasks();
    expect(service.isAdmin()).toBeFalse();
  }));
});
