import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { unfinishedStore } from '../../core/drafts/unfinished-store';
import { auth, firebaseAuthApi } from '../../core/firebase/firebase';
import { AccountComponent } from './account.component';
import { accountApi, AccountService } from './account.service';
import { EXPORT_LIMIT, DataExportService, fileApi } from './data-export.service';

describe('AccountComponent', () => {
  const user = signal<{ uid: string; email: string | null; displayName: string | null } | null>(null);
  const progress = signal<{ done: number; total: number } | null>(null);
  let remove: jasmine.Spy;
  let collect: jasmine.Spy;
  let fixture: ComponentFixture<AccountComponent>;
  let element: HTMLElement;

  beforeEach(() => {
    user.set({ uid: 'ada', email: 'ada@example.com', displayName: 'Ada' });
    remove = jasmine.createSpy('delete').and.callFake(async () => user.set(null));
    collect = jasmine.createSpy('export').and.resolveTo({ games: [] });
    TestBed.configureTestingModule({
      imports: [AccountComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { user } },
        { provide: DataExportService, useValue: { export: collect, progress } },
        { provide: AccountService, useValue: { delete: remove } },
      ],
    });
    fixture = TestBed.createComponent(AccountComponent);
    element = fixture.nativeElement;
    fixture.detectChanges();
  });

  async function press(label: string): Promise<void> {
    Array.from(element.querySelectorAll('button')).find((button) => button.textContent?.trim() === label)!.click();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('deletes the account only after a second confirmation', async () => {
    expect(element.textContent).toContain('Signed in as ada@example.com');
    await press('Delete account');
    expect(remove).not.toHaveBeenCalled();
    await press('Delete permanently');
    expect(remove).toHaveBeenCalledTimes(1);
    expect(element.querySelector('[role="status"]')?.textContent).toContain('were deleted');
    expect(element.querySelector('button')).toBeNull();
  });

  it('downloads the saved data as a dated file and keeps a link to it', async () => {
    const create = spyOn(fileApi, 'create').and.returnValue('blob:test');
    const release = spyOn(fileApi, 'release');
    const save = spyOn(fileApi, 'save');
    await press('Download my data');
    expect(JSON.parse(create.calls.mostRecent().args[0])).toEqual({ games: [] });
    expect(save.calls.mostRecent().args[0]).toBe('blob:test');
    expect(save.calls.mostRecent().args[1]).toMatch(/^gamerecordhub-\d{4}-\d{2}-\d{2}\.json$/);
    const link = element.querySelector<HTMLAnchorElement>('[role="status"] a')!;
    expect(link.href).toBe('blob:test');
    expect(link.download).toBe(save.calls.mostRecent().args[1]);
    expect(release).not.toHaveBeenCalled();
    fixture.destroy();
    expect(release).toHaveBeenCalledOnceWith('blob:test');
  });

  it('shows how far a long export is', () => {
    collect.and.returnValue(new Promise(() => undefined));
    void fixture.componentInstance.export();
    progress.set({ done: 12, total: 449 });
    fixture.detectChanges();
    expect(element.querySelector('section button')?.textContent).toContain('12/449');
    progress.set(null);
  });

  it('saves no file when the data is incomplete, and can try again', async () => {
    spyOn(console, 'error');
    const save = spyOn(fileApi, 'save');
    collect.and.rejectWith(new Error('offline'));
    await press('Download my data');
    expect(save).not.toHaveBeenCalled();
    expect(element.querySelector('[role="alert"]')?.textContent).toContain('Unable to prepare your data');
    collect.and.resolveTo({});
    await press('Download my data');
    expect(save).toHaveBeenCalledTimes(1);
    expect(element.querySelector('[role="alert"]')).toBeNull();
  });

  it('saves the same file again for a few minutes, and never for another account', async () => {
    const now = spyOn(Date, 'now').and.returnValue(0);
    spyOn(fileApi, 'create').and.returnValue('blob:test');
    const release = spyOn(fileApi, 'release');
    const save = spyOn(fileApi, 'save');
    await press('Download my data');
    await press('Download my data');
    expect(collect).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledTimes(2);
    now.and.returnValue(300_000);
    await press('Download my data');
    expect(collect).toHaveBeenCalledTimes(2);
    release.calls.reset();

    user.set({ uid: 'mia', email: 'mia@example.com', displayName: 'Mia' });
    fixture.detectChanges();
    expect(release).toHaveBeenCalledOnceWith('blob:test');
    expect(element.querySelector('[role="status"] a')).toBeNull();
    await press('Download my data');
    expect(collect).toHaveBeenCalledTimes(3);
  });

  it('drops an export that finishes after the account changed', async () => {
    const save = spyOn(fileApi, 'save');
    collect.and.callFake(async () => { user.set({ uid: 'mia', email: 'mia@example.com', displayName: 'Mia' }); return {}; });
    await press('Download my data');
    expect(save).not.toHaveBeenCalled();
  });

  it('explains when the database quota is used up', async () => {
    spyOn(console, 'error');
    collect.and.rejectWith({ code: 'resource-exhausted' });
    await press('Download my data');
    expect(element.querySelector('[role="alert"]')?.textContent).toContain('reached its limit');
    collect.and.rejectWith(new Error(EXPORT_LIMIT));
    await press('Download my data');
    expect(element.querySelector('[role="alert"]')?.textContent).toContain('3 times per hour');
  });

  it('does not delete the account while it is being exported', async () => {
    let finish!: (data: object) => void;
    collect.and.returnValue(new Promise((done) => { finish = done; }));
    spyOn(fileApi, 'save');
    await press('Delete account');
    const first = fixture.componentInstance.export();
    void fixture.componentInstance.export();
    fixture.detectChanges();
    expect(collect).toHaveBeenCalledTimes(1);
    expect(element.querySelector<HTMLButtonElement>('.danger')!.disabled).toBeTrue();
    finish({});
    await first;
  });

  it('can be cancelled', async () => {
    await press('Delete account');
    await press('Keep my account');
    expect(remove).not.toHaveBeenCalled();
    expect(element.textContent).not.toContain('Delete permanently');
  });

  it('shows how to delete an account to guests', () => {
    user.set(null);
    fixture.detectChanges();
    expect(element.querySelector('button')).toBeNull();
    expect(element.querySelector('a[href="/login"]')).not.toBeNull();
    expect(element.textContent).toContain('Sign in with the account you want to delete');
  });

  it('reports a failure and lets the user try again', async () => {
    spyOn(console, 'error');
    remove.and.rejectWith(new Error('offline'));
    await press('Delete account');
    await press('Delete permanently');
    expect(element.querySelector('.error')?.textContent).toContain('Unable to delete your account');
    remove.and.resolveTo();
    await press('Delete permanently');
    expect(element.querySelector('[role="status"]')).not.toBeNull();
  });

  it('sends one request however often the button is pressed', async () => {
    let finish!: () => void;
    remove.and.returnValue(new Promise<void>((done) => { finish = done; }));
    await press('Delete account');
    const first = fixture.componentInstance.delete();
    void fixture.componentInstance.delete();
    fixture.detectChanges();
    expect(Array.from(element.querySelectorAll('button')).every((button) => button.disabled)).toBeTrue();
    expect(remove).toHaveBeenCalledTimes(1);
    finish();
    await first;
  });
});

describe('AccountService', () => {
  let call: jasmine.Spy;
  let signOut: jasmine.Spy;

  beforeEach(() => {
    call = jasmine.createSpy('call').and.resolveTo();
    signOut = spyOn(firebaseAuthApi, 'signOut').and.resolveTo();
    spyOn(accountApi, 'getFunctions').and.returnValue({} as never);
    spyOn(accountApi, 'httpsCallable').and.returnValue(call as never);
  });

  it('deletes the account before signing out', async () => {
    await new AccountService().delete();
    expect((accountApi.httpsCallable as unknown as jasmine.Spy).calls.mostRecent().args[1]).toBe('deleteAccount');
    expect(call).toHaveBeenCalledBefore(signOut);
  });

  it('removes the unfinished games of the account from this browser', async () => {
    const game = { id: 'a', slug: 'azul' as const, updatedAt: 1, players: [], state: {} };
    unfinishedStore.write([{ ...game, uid: 'user-1' }, { ...game, id: 'b', uid: null }]);
    const signedIn = Object.getOwnPropertyDescriptor(auth, 'currentUser')!;
    Object.defineProperty(auth, 'currentUser', { ...signedIn, value: { uid: 'user-1' } });
    await new AccountService().delete();
    Object.defineProperty(auth, 'currentUser', signedIn);
    expect(unfinishedStore.read()!.map(({ id }) => id)).toEqual(['b']);
    unfinishedStore.write([]);
  });

  it('stays signed in when the deletion fails', async () => {
    call.and.rejectWith(new Error('offline'));
    await expectAsync(new AccountService().delete()).toBeRejected();
    expect(signOut).not.toHaveBeenCalled();
  });

  it('does not report a failed sign-out as a failed deletion', async () => {
    spyOn(console, 'error');
    signOut.and.rejectWith(new Error('failed'));
    await expectAsync(new AccountService().delete()).toBeResolved();
  });
});
