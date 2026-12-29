import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';

import { AuthService } from '../auth/auth.service';
import { UNFINISHED_KEY, UnfinishedGame, unfinishedStore } from './unfinished-store';

/** The games that were scored on this device but not completed. Any number can be open at once. */
@Injectable({ providedIn: 'root' })
export class UnfinishedGamesService {
  private readonly auth = inject(AuthService);
  /** Also holds the games while this page is open when the browser blocks storage. */
  private readonly all = signal(unfinishedStore.read() ?? []);
  /** The latest first. Games of another account stay hidden; games scored without signing in are for anyone here. */
  readonly games = computed(() => {
    const uid = this.auth.user()?.uid ?? null;
    return this.all().filter((game) => game.uid === null || game.uid === uid).sort((a, b) => b.updatedAt - a.updatedAt);
  });

  constructor() {
    const onStorage = ({ key }: StorageEvent) => {
      if (key === UNFINISHED_KEY || key === null) this.all.set(this.current());
    };
    window.addEventListener('storage', onStorage);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('storage', onStorage));
  }

  find(id: string | null): UnfinishedGame | null {
    return this.games().find((game) => game.id === id) ?? null;
  }

  /** Adds or replaces a game. Returns whether it will still be there after leaving the app. */
  put(game: UnfinishedGame): boolean {
    return this.change((games) => [...games.filter(({ id }) => id !== game.id), game]);
  }

  remove(id: string): void {
    if (this.current().some((game) => game.id === id)) this.change((games) => games.filter((game) => game.id !== id));
  }

  private change(update: (games: UnfinishedGame[]) => UnfinishedGame[]): boolean {
    const games = update(this.current());
    this.all.set(games);
    return unfinishedStore.write(games);
  }

  private current(): UnfinishedGame[] {
    return unfinishedStore.read() ?? this.all();
  }
}
