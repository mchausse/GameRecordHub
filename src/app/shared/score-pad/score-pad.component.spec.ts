import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { SavedPlayer } from '../../core/players/player.models';
import { ScorePadComponent } from './score-pad.component';

describe('ScorePadComponent', () => {
  const user = signal<{ uid: string } | null>(null);
  let fixture: ComponentFixture<ScorePadComponent>;
  let element: HTMLElement;

  beforeEach(() => {
    user.set(null);
    TestBed.configureTestingModule({
      imports: [ScorePadComponent],
      providers: [provideRouter([]), { provide: AuthService, useValue: { user } }],
    });
    fixture = TestBed.createComponent(ScorePadComponent);
    element = fixture.nativeElement;
    set({ slug: 'azul', rulesUrl: 'https://example.com/rules', names: ['Ada', 'Player 2'], playerIds: ['ada', null], totals: [0, 0], result: 'Match tied' });
  });

  function set(inputs: Record<string, unknown>): void {
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
  }

  const best = () => Array.from(element.querySelectorAll('.pad tfoot td'), (cell) => cell.classList.contains('best'));

  it('highlights the highest total, shared or not, once there are scores', () => {
    expect(best()).toEqual([false, false]);
    for (const [totals, expected] of [
      [[3, 8], [false, true]], [[8, 8], [true, true]], [[-4, -9], [true, false]], [[null, 5], [false, false]],
      [[1, 2, 3, 3], [false, false, true, true]], [[7], [false]],
    ]) {
      set({ totals });
      expect(best()).withContext(String(totals)).toEqual(expected as boolean[]);
    }
    set({ totals: [null, 5] });
    expect(element.querySelector('.pad tfoot td')?.textContent).toBe('–');
  });

  it('offers saved players only once and only when signed in', async () => {
    const savedPlayers = ['ada', 'grace'].map((id) => ({ id, name: id })) as SavedPlayer[];
    set({ savedPlayers });
    expect(element.querySelector('.name-row select')).toBeNull();
    user.set({ uid: 'owner' });
    fixture.detectChanges();
    await fixture.whenStable();
    const [first, second] = Array.from(element.querySelectorAll<HTMLSelectElement>('.name-row select'));
    expect(first.value).toBe('ada');
    expect(Array.from(first.options, (option) => option.disabled)).toEqual([false, false, false]);
    expect(Array.from(second.options, (option) => option.disabled)).toEqual([false, true, false]);
    expect(element.querySelectorAll('.name-row input')).toHaveSize(1);
    const change = jasmine.createSpy();
    fixture.componentInstance.playerChange.subscribe(change);
    second.value = 'grace';
    second.dispatchEvent(new Event('change'));
    expect(change).toHaveBeenCalledOnceWith({ index: 1, id: 'grace' });
  });

  it('brings a name back when its field is left empty', async () => {
    set({ names: ['Ada', 'Grace'], playerIds: [null, null] });
    fixture.componentInstance.nameChange.subscribe(({ index, name }) =>
      set({ names: fixture.componentInstance.names().map((value, seat) => seat === index ? name : value) }));
    await fixture.whenStable();
    const input = element.querySelectorAll<HTMLInputElement>('.name-row input')[1];
    input.dispatchEvent(new Event('focus'));
    expect(fixture.componentInstance.names()).toEqual(['Ada', '']);
    input.dispatchEvent(new Event('blur'));
    expect(fixture.componentInstance.names()).toEqual(['Ada', 'Grace']);
    input.dispatchEvent(new Event('focus'));
    for (const text of ['M', '']) {
      input.value = text;
      input.dispatchEvent(new Event('input'));
    }
    input.dispatchEvent(new Event('blur'));
    expect(fixture.componentInstance.names()).withContext('after erasing a replacement').toEqual(['Ada', 'Grace']);
    input.dispatchEvent(new Event('focus'));
    input.value = 'Mia';
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
    expect(fixture.componentInstance.names()).toEqual(['Ada', 'Mia']);
  });

  it('asks guests to sign in and locks the sheet while saving', () => {
    expect(element.querySelector('.sign-in-to-save')?.getAttribute('href')).toBe('/login');
    user.set({ uid: 'owner' });
    set({ canSave: false });
    const button = element.querySelector<HTMLButtonElement>('.actions .primary')!;
    const save = jasmine.createSpy();
    fixture.componentInstance.save.subscribe(save);
    button.click();
    expect(save).not.toHaveBeenCalled();
    set({ canSave: true });
    button.click();
    expect(save).toHaveBeenCalledTimes(1);
    set({ saving: true });
    expect(element.querySelector<HTMLFieldSetElement>('.pad-sheet')!.disabled).toBeTrue();
    expect(button.textContent).toBe('Saving…');
  });

  it('shows loading, errors and messages', () => {
    set({ ready: false });
    expect(element.querySelector('.pad')).toBeNull();
    expect(element.querySelector('[role="status"]')?.textContent).toContain('Loading');
    set({ error: 'Offline' });
    expect(element.querySelector('[role="alert"]')?.textContent).toBe('Offline');
    set({ ready: true, message: 'Saved' });
    expect(element.querySelector('.complete-bar ~ .error')?.textContent).toBe('Offline');
    expect(element.querySelector('.notice')?.textContent).toBe('Saved');
  });
});
