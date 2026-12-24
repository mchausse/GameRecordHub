export const TOO_MANY_REQUESTS = 'Too many requests were made. Please wait a few minutes and try again.';
export const DATABASE_TIMEOUT = 'The database did not answer in time.';

export interface GuardLimits {
  /** Milliseconds these limits apply to. */
  window: number;
  requests: number;
  documents: number;
}

/**
 * Stops a page that sends far more requests than a person could cause, such as a loop left by a bug.
 * Each open page counts for itself. This protects against our own mistakes, not against someone
 * calling the database without the app.
 */
export class RequestGuard {
  private entries: Array<{ at: number; documents: number }> = [];
  private reported = false;

  constructor(private readonly limits: GuardLimits) {}

  /** Call before each request: throws, without sending it, once a limit is reached. */
  start(now = Date.now()): { documents: number } {
    this.entries = this.entries.filter(({ at }) => now - at < this.limits.window);
    const documents = this.entries.reduce((sum, entry) => sum + entry.documents, 0);
    if (this.entries.length >= this.limits.requests || documents >= this.limits.documents) {
      // Once, or a loop would also flood the console.
      if (!this.reported) console.error(`Database requests stopped: ${this.entries.length} requests, ${documents} documents.`);
      this.reported = true;
      throw new Error(TOO_MANY_REQUESTS);
    }
    this.reported = false;
    const entry = { at: now, documents: 1 };
    this.entries.push(entry);
    return entry;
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
    const entry = guard.start();
    const result = await answered(read(...args), timeout);
    // An empty result is still charged as one read.
    entry.documents = Math.max(1, typeof result?.size === 'number' ? result.size : 1);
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
