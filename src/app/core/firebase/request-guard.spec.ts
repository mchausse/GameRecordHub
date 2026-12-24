import { DATABASE_TIMEOUT, RequestGuard, TOO_MANY_REQUESTS, guardedRead, guardedWrite } from './request-guard';

describe('RequestGuard', () => {
  beforeEach(() => spyOn(console, 'error'));

  it('stops a request loop, reports it once, and recovers after the window', () => {
    const guard = new RequestGuard({ window: 1000, requests: 3, documents: 100 });
    for (const now of [0, 1, 2]) guard.start(now);
    for (let now = 3; now < 50; now++) expect(() => guard.start(now)).toThrowError(TOO_MANY_REQUESTS);
    expect(console.error).toHaveBeenCalledTimes(1);
    expect(() => guard.start(1000)).not.toThrow();
  });

  it('stops repeated large reads before sending the next one', async () => {
    const read = jasmine.createSpy('read').and.resolveTo({ size: 449 });
    const guarded = guardedRead(new RequestGuard({ window: 60_000, requests: 300, documents: 1000 }), read);
    for (let index = 0; index < 3; index++) expect((await guarded('games')).size).toBe(449);
    await expectAsync(guarded('games')).toBeRejectedWithError(TOO_MANY_REQUESTS);
    expect(read).toHaveBeenCalledTimes(3);
    expect(read).toHaveBeenCalledWith('games');
  });

  it('counts an empty result as one document', async () => {
    const guarded = guardedRead(new RequestGuard({ window: 60_000, requests: 300, documents: 2 }), async () => ({ size: 0 }));
    await guarded();
    await guarded();
    await expectAsync(guarded()).toBeRejected();
  });

  it('gives up on a read that never answers', async () => {
    const guarded = guardedRead(new RequestGuard({ window: 1000, requests: 3, documents: 3 }), () => new Promise(() => undefined), 10);
    await expectAsync(guarded()).toBeRejectedWithError(DATABASE_TIMEOUT);
  });

  it('limits writes separately and passes on their failures', async () => {
    const write = jasmine.createSpy('write').and.resolveTo('saved');
    const guarded = guardedWrite(new RequestGuard({ window: 60_000, requests: 2, documents: 10 }), write);
    expect(await guarded(1, 2)).toBe('saved');
    expect(write).toHaveBeenCalledWith(1, 2);
    write.and.rejectWith(new Error('denied'));
    await expectAsync(guarded()).toBeRejectedWithError('denied');
    await expectAsync(guarded()).toBeRejectedWithError(TOO_MANY_REQUESTS);
    expect(write).toHaveBeenCalledTimes(2);
  });
});
