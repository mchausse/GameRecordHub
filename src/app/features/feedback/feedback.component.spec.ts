import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { FeedbackComponent } from './feedback.component';
import { feedbackApi, FeedbackService } from './feedback.service';

describe('FeedbackComponent', () => {
  const user = signal<{ email: string | null } | null>(null);
  let send: jasmine.Spy;
  let fixture: ComponentFixture<FeedbackComponent>;
  let element: HTMLElement;

  beforeEach(() => {
    user.set(null);
    send = jasmine.createSpy('send').and.resolveTo();
    TestBed.configureTestingModule({
      imports: [FeedbackComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { user } },
        { provide: FeedbackService, useValue: { send } },
      ],
    });
  });

  async function create(): Promise<void> {
    fixture = TestBed.createComponent(FeedbackComponent);
    element = fixture.nativeElement;
    await update();
  }

  async function update(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function type(name: string, value: string): void {
    const field = element.querySelector<HTMLInputElement>(`[name="${name}"]`)!;
    field.value = value;
    field.dispatchEvent(new Event(field.tagName === 'SELECT' ? 'change' : 'input'));
  }

  async function submit(): Promise<void> {
    element.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    await update();
  }

  const error = () => element.querySelector('[role="alert"]')?.textContent;

  it('sends a guest message without an email address and thanks them', async () => {
    await create();
    type('type', 'bug');
    type('message', '  The total is wrong.  ');
    await submit();
    expect(send).toHaveBeenCalledOnceWith({ type: 'bug', message: 'The total is wrong.', email: '', website: '' });
    expect(element.querySelector('[role="status"]')?.textContent).toContain('Your message was sent');
    element.querySelector<HTMLButtonElement>('button')!.click();
    await update();
    expect(element.querySelector<HTMLTextAreaElement>('textarea')!.value).toBe('');
  });

  it('labels every field and keeps the bot trap away from people', async () => {
    await create();
    for (const field of Array.from(element.querySelectorAll('input, select, textarea'))) {
      expect(element.querySelector(`label[for="${field.id}"]`)).withContext(field.id).not.toBeNull();
    }
    const trap = element.querySelector<HTMLInputElement>('[name="website"]')!;
    expect(trap.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(trap.tabIndex).toBe(-1);
    type('website', 'https://spam.example');
    type('message', 'Hello');
    await submit();
    expect(send.calls.mostRecent().args[0].website).toBe('https://spam.example');
  });

  it('offers the address of a signed-in user, who can remove it', async () => {
    user.set({ email: 'ada@example.com' });
    await create();
    expect(element.querySelector<HTMLInputElement>('[name="email"]')!.value).toBe('ada@example.com');
    type('email', '');
    type('message', 'Hello');
    await submit();
    expect(send.calls.mostRecent().args[0].email).toBe('');
  });

  it('explains what to correct before sending', async () => {
    await create();
    type('message', '   ');
    await submit();
    expect(error()).toBe('Enter a message.');
    type('message', 'Hello');
    for (const email of ['ada', 'ada@example']) {
      type('email', email);
      await submit();
      expect(error()).withContext(email).toContain('valid email address');
    }
    expect(send).not.toHaveBeenCalled();
    type('email', 'ada@example.com');
    await submit();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('keeps the message when sending fails', async () => {
    spyOn(console, 'error');
    await create();
    type('message', 'Hello');
    for (const [reason, text] of [
      [{ code: 'functions/unavailable' }, 'Unable to send your message'], [{ code: 'functions/resource-exhausted' }, 'Too many messages'],
      [null, 'Unable to send your message'],
    ] as const) {
      send.and.rejectWith(reason);
      await submit();
      expect(error()).toContain(text);
      expect(element.querySelector('textarea')!.value).toBe('Hello');
    }
  });

  it('sends one message however often the button is pressed', async () => {
    let finish!: () => void;
    send.and.returnValue(new Promise<void>((done) => { finish = done; }));
    await create();
    type('message', 'Hello');
    const button = element.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    button.click();
    fixture.detectChanges();
    expect(button.disabled).toBeTrue();
    element.querySelector('form')!.dispatchEvent(new Event('submit'));
    expect(send).toHaveBeenCalledTimes(1);
    finish();
    await update();
    expect(element.querySelector('[role="status"]')).not.toBeNull();
  });
});

describe('FeedbackService', () => {
  it('calls the feedback function', async () => {
    const call = jasmine.createSpy('call').and.resolveTo();
    spyOn(feedbackApi, 'getFunctions').and.returnValue({} as never);
    const callable = spyOn(feedbackApi, 'httpsCallable').and.returnValue(call as never);
    const feedback = { type: 'idea', message: 'Hello', email: '', website: '' } as const;
    await new FeedbackService().send(feedback);
    expect(callable.calls.mostRecent().args[1]).toBe('sendFeedback');
    expect(call).toHaveBeenCalledOnceWith(feedback);
  });
});
