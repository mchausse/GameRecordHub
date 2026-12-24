export const TOO_MANY_REQUESTS = 'Too many requests were made. Please wait a few minutes and try again.';
export const DATABASE_TIMEOUT = 'The database did not answer in time.';

export interface GuardLimits {
  /** Milliseconds these limits apply to. */
  window: number;
  requests: number;
  documents: number;
  /** Shares the count between tabs and keeps it after a reload, under this storage key. */
  key?: string;
  message?: string;
}

interface Entry { id: number; at: number; documents: number }

/**
 * Stops far more requests than a person needs, from a loop left by a bug or from someone
 * pressing a button or reloading over and over. It cannot stop someone who calls the database
 * without the app or who clears their browser data: that needs App Check.
 */
export class RequestGuard {
  private entries: Entry[] = [];
  private reported = false;

  constructor(private readonly limits: GuardLimits) {}

  /** Call before each request: throws, without sending it, once a limit is reached. */
  start(now = Date.now()): (documents: number) => void {
    const entries = this.load().filter(({ at }) => now >= at && now - at < this.limits.window);
    const total = entries.reduce((sum, { documents }) => sum + documents, 0);
    if (entries.length >= this.limits.requests || total >= this.limits.documents) {
      // Once, or a loop would also flood the console.
      if (!this.reported) console.error(`Database requests stopped: ${entries.length} requests, ${total} documents.`);
      this.reported = true;
      throw new Error(this.limits.message ?? TOO_MANY_REQUESTS);
    }
    this.reported = false;
    const id = Math.random();
    this.save([...entries, { id, at: now, documents: 1 }]);
    return (documents) => this.save(this.load().map((entry) => entry.id === id ? { ...entry, documents } : entry));
  }

  private load(): Entry[] {
    if (!this.limits.key) return this.entries;
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(this.limits.key) ?? '[]');
      return Array.isArray(stored) ? stored.filter((entry) => Number.isFinite(entry?.at) && Number.isFinite(entry?.documents)) : [];
    } catch {
      return this.entries;
    }
  }

  private save(entries: Entry[]): void {
    this.entries = entries;
    if (!this.limits.key) return;
    try {
      localStorage.setItem(this.limits.key, JSON.stringify(entries));
    } catch {
      // Without storage, this page still counts for itself.
    }
  }
}

/** Fails when no answer comes. The Firestore SDK retries forever when its quota is used up. */
export async function answered<T>(request: Promise<T>, timeout: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(DATABASE_TIMEOUT)), timeout);
  });
  try {
    return await Promise.race([request, limit]);
  } finally {
    clearTimeout(timer);
  }
}

type Request = (...args: any[]) => Promise<any>;

/** Limits a read, counts the documents it returned, and never waits forever. */
export function guardedRead<F extends Request>(guard: RequestGuard, read: F, timeout = 30_000): F {
  return (async (...args: Parameters<F>) => {
    const count = guard.start();
    const result = await answered(read(...args), timeout);
    // An empty result is still charged as one read.
    if (result?.size > 1) count(result.size);
    return result;
  }) as F;
}

/** Limits a write. It has no time limit: an offline write is sent later, so it has not failed. */
export function guardedWrite<F extends Request>(guard: RequestGuard, write: F): F {
  return (async (...args: Parameters<F>) => {
    guard.start();
    return write(...args);
  }) as F;
}
