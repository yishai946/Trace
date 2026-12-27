import { AdminCommander, AdminCommanderList } from '@trace/schemas';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  createTestApp,
  injectAs,
  resetDb,
  signInAdmin,
  signInCommander,
  signInSearcher,
  type TestContext,
} from '../../testing';

describe('an admin creates commander accounts (UC-C31, decision 123)', () => {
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

  const body = { name: 'דנה מנהלת', email: 'Dana@Trace.test', password: 'a-long-first-password' };

  it('makes a commander who signs in with the password the admin typed', async () => {
    const inject = injectAs(ctx, await signInAdmin(ctx));
    const res = await inject({ method: 'POST', url: '/api/admin/commanders', payload: body });
    expect(res.statusCode).toBe(201);
    expect(AdminCommander.parse(res.json())).toMatchObject({ name: 'דנה מנהלת', email: 'dana@trace.test' });
    const signIn = await ctx.app.inject({
      method: 'POST',
      url: '/api/auth/sign-in/email',
      payload: { email: 'dana@trace.test', password: body.password },
    });
    expect(signIn.statusCode).toBe(200);
    expect(signIn.json().user.role).toBe('commander');
  });

  it('refuses an email that is taken, and a short password', async () => {
    const inject = injectAs(ctx, await signInAdmin(ctx));
    await inject({ method: 'POST', url: '/api/admin/commanders', payload: body });
    const again = await inject({
      method: 'POST',
      url: '/api/admin/commanders',
      payload: { ...body, email: 'dana@trace.test' },
    });
    expect(again.statusCode).toBe(409);
    expect(again.json().error.code).toBe('EMAIL_IN_USE');
    const short = await inject({
      method: 'POST',
      url: '/api/admin/commanders',
      payload: { ...body, email: 'x@trace.test', password: 'short' },
    });
    expect(short.statusCode).toBe(400);
  });

  it('lists only commanders, with no password, and counts their running missions', async () => {
    const admin = await signInAdmin(ctx);
    const commander = await signInCommander(ctx);
    await signInSearcher(ctx);
    const res = await injectAs(ctx, admin)({ method: 'GET', url: '/api/admin/commanders' });
    const list = AdminCommanderList.parse(res.json());
    expect(list.map((c) => c.id)).toEqual([commander.userId]);
    expect(list[0]?.activeMissions).toBe(0);
    expect(JSON.stringify(res.json())).not.toMatch(/password/i);
  });

  it('is closed to commanders and searchers', async () => {
    for (const user of [await signInCommander(ctx), await signInSearcher(ctx)]) {
      const headers = user.headers;
      expect((await ctx.app.inject({ method: 'GET', url: '/api/admin/commanders', headers })).statusCode).toBe(403);
      expect(
        (await ctx.app.inject({ method: 'POST', url: '/api/admin/commanders', headers, payload: body })).statusCode,
      ).toBe(403);
    }
  });
});
