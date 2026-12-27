import { AdminMe, ApiError } from '@trace/schemas';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { users } from '../../db/schema';
import {
  createTestApp,
  injectAs,
  resetDb,
  signInAdmin,
  signInCommander,
  signInSearcher,
  type TestContext,
} from '../../testing';

describe('the admin role (decisions 117 and 118)', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDb(ctx.db);
  });
  afterAll(async () => {
    await ctx.close();
  });

  it('lets an admin in and tells the session the role', async () => {
    const inject = injectAs(ctx, await signInAdmin(ctx));
    const res = await inject({ method: 'GET', url: '/api/admin/me' });
    expect(res.statusCode).toBe(200);
    expect(AdminMe.parse(res.json()).name).toBe('מנהל כוח');
    const session = (await inject({ method: 'GET', url: '/api/auth/get-session' })).json();
    expect(session.user.role).toBe('admin');
  });

  it('turns away a commander and a searcher with 403, and a visitor with 401', async () => {
    const commander = await injectAs(ctx, await signInCommander(ctx))({ method: 'GET', url: '/api/admin/me' });
    expect(commander.statusCode).toBe(403);
    expect(ApiError.parse(commander.json()).error.code).toBe('FORBIDDEN');
    const searcher = await injectAs(ctx, await signInSearcher(ctx))({ method: 'GET', url: '/api/admin/me' });
    expect(searcher.statusCode).toBe(403);
    expect((await ctx.app.inject({ method: 'GET', url: '/api/admin/me' })).statusCode).toBe(401);
  });

  it('keeps an admin out of the mission routes', async () => {
    const inject = injectAs(ctx, await signInAdmin(ctx));
    expect((await inject({ method: 'GET', url: '/api/missions' })).statusCode).toBe(403);
    expect((await inject({ method: 'PUT', url: '/api/me/phone', payload: { phoneNumber: null } })).statusCode).toBe(
      403,
    );
  });

  it('cannot be made through the API: a commander cannot raise their own role', async () => {
    const commander = await signInCommander(ctx);
    await injectAs(ctx, commander)({ method: 'POST', url: '/api/auth/update-user', payload: { role: 'admin' } });
    const [row] = await ctx.db.select({ role: users.role }).from(users).where(eq(users.id, commander.userId));
    expect(row?.role).toBe('commander');
    const signUp = await ctx.app.inject({
      method: 'POST',
      url: '/api/auth/sign-up/email',
      payload: { email: 'new@trace.test', password: 'correct-horse-battery', name: 'x', role: 'admin' },
    });
    expect(signUp.statusCode).toBeGreaterThanOrEqual(400);
    expect(await ctx.db.select().from(users).where(eq(users.email, 'new@trace.test'))).toEqual([]);
  });
});
