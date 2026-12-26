import { ApiError, Mission } from '@trace/schemas';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestApp, injectAs, resetDb, signInCommander, signInSearcher, type TestContext } from '../../testing';
import { JOIN_CODE_LIMIT } from './participants.joinLimit';

const WRONG = '/api/join/ZZ-ZZZ';

describe('join code guess limit (#789)', () => {
  let ctx: TestContext;
  let right: string;
  let searcher: ReturnType<typeof injectAs>;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(() => ctx.close());
  afterEach(() => vi.useRealTimers());

  beforeEach(async () => {
    await resetDb(ctx.db);
    const commander = injectAs(ctx, await signInCommander(ctx));
    const res = await commander({
      method: 'POST',
      url: '/api/missions',
      payload: {
        name: 'מסע',
        rallyPoint: { type: 'Point', coordinates: [35.13, 31.78] },
        lkp: { position: { type: 'Point', coordinates: [35.137, 31.769] }, observedAt: '2026-10-03T13:05:00+03:00' },
      },
    });
    right = `/api/join/${Mission.parse(res.json()).joinCode}`;
    searcher = injectAs(ctx, await signInSearcher(ctx));
  });

  const guess = async (times: number) => {
    for (let i = 0; i < times; i += 1) {
      expect((await searcher({ method: i % 2 ? 'POST' : 'GET', url: WRONG })).statusCode).toBe(404);
    }
  };

  it('refuses every code, the right one too, after the wrong ones of a minute, until it passes', async () => {
    await guess(JOIN_CODE_LIMIT.max);

    const res = await searcher({ method: 'GET', url: right });
    expect(res.statusCode).toBe(429);
    expect(ApiError.parse(res.json()).error.code).toBe('TOO_MANY_JOIN_ATTEMPTS');
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
    expect((await searcher({ method: 'POST', url: right })).statusCode).toBe(429);

    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + JOIN_CODE_LIMIT.windowSeconds * 1000 + 1000 });
    expect((await searcher({ method: 'GET', url: right })).statusCode).toBe(200);
  });

  it('does not count right codes, and counts each searcher on their own', async () => {
    for (let i = 0; i <= JOIN_CODE_LIMIT.max; i += 1) {
      expect((await searcher({ method: 'GET', url: right })).statusCode).toBe(200);
    }
    await guess(JOIN_CODE_LIMIT.max);
    const other = injectAs(ctx, await signInSearcher(ctx));
    expect((await other({ method: 'GET', url: right })).statusCode).toBe(200);
  });
});
