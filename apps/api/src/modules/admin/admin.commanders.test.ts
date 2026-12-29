import { AdminCommander, AdminCommanderList } from '@trace/schemas';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import { resetPassword } from '../../auth';
import { accounts, users } from '../../db/schema';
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
    const spaces = await inject({
      method: 'POST',
      url: '/api/admin/commanders',
      payload: { ...body, email: 'x@trace.test', password: ' '.repeat(12) },
    });
    expect(spaces.statusCode).toBe(400);
  });

  it('makes one account when requests for one email arrive together', async () => {
    const inject = injectAs(ctx, await signInAdmin(ctx));
    const send = () => inject({ method: 'POST', url: '/api/admin/commanders', payload: body });
    const answers = await Promise.all(Array.from({ length: 6 }, send));
    expect(answers.map((res) => res.statusCode).sort()).toEqual([201, 409, 409, 409, 409, 409]);
    const refused = answers.filter((res) => res.statusCode === 409).map((res) => res.json().error.code);
    expect(new Set(refused)).toEqual(new Set(['EMAIL_IN_USE']));
  });

  it('leaves no account behind when the password cannot be saved', async () => {
    const inject = injectAs(ctx, await signInAdmin(ctx));
    const send = () => inject({ method: 'POST', url: '/api/admin/commanders', payload: body });
    const { internalAdapter } = await ctx.auth.$context;
    vi.spyOn(internalAdapter, 'linkAccount').mockRejectedValueOnce(new Error('the database went away'));
    expect((await send()).statusCode).toBe(500);
    expect((await send()).statusCode).toBe(201);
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

  describe('password reset', () => {
    const signIn = (email: string, password: string) =>
      ctx.app.inject({ method: 'POST', url: '/api/auth/sign-in/email', payload: { email, password } });

    it('gives a commander a new password and signs them out everywhere', async () => {
      const admin = await signInAdmin(ctx);
      const commander = await signInCommander(ctx);
      const res = await injectAs(
        ctx,
        admin,
      )({
        method: 'PUT',
        url: `/api/admin/commanders/${commander.userId}/password`,
        payload: { password: 'a-brand-new-passphrase' },
      });
      expect(res.statusCode).toBe(204);
      const [{ email = '' } = {}] = await ctx.db
        .select({ email: users.email })
        .from(users)
        .where(eq(users.id, commander.userId));
      expect((await signIn(email, 'correct-horse-battery')).statusCode).toBe(401);
      expect((await signIn(email, 'a-brand-new-passphrase')).statusCode).toBe(200);
      const old = await ctx.app.inject({ method: 'GET', url: '/api/auth/get-session', headers: commander.headers });
      expect(old.json()).toBeNull();
    });

    it('gives a password to a commander who was left without one, and to no searcher', async () => {
      const admin = await signInAdmin(ctx);
      const commander = await signInCommander(ctx);
      const searcher = await signInSearcher(ctx);
      await ctx.db.delete(accounts).where(eq(accounts.userId, commander.userId));
      const res = await injectAs(
        ctx,
        admin,
      )({
        method: 'PUT',
        url: `/api/admin/commanders/${commander.userId}/password`,
        payload: { password: 'a-brand-new-passphrase' },
      });
      expect(res.statusCode).toBe(204);
      const [{ email = '' } = {}] = await ctx.db
        .select({ email: users.email })
        .from(users)
        .where(eq(users.id, commander.userId));
      expect((await signIn(email, 'a-brand-new-passphrase')).statusCode).toBe(200);
      expect(await resetPassword(ctx.auth, searcher.userId, 'a-brand-new-passphrase')).toBe(false);
      expect(await ctx.db.select().from(accounts).where(eq(accounts.userId, searcher.userId))).toEqual([]);
      // The same repair for an admin, which only the reset-password command reaches.
      await ctx.db.delete(accounts).where(eq(accounts.userId, admin.userId));
      expect(await resetPassword(ctx.auth, admin.userId, 'a-brand-new-passphrase')).toBe(true);
    });

    it('refuses a short password, an admin, an unknown id, commanders and searchers', async () => {
      const admin = await signInAdmin(ctx);
      const commander = await signInCommander(ctx);
      const put = (who: Parameters<typeof injectAs>[1], id: string, password = 'a-brand-new-passphrase') =>
        injectAs(ctx, who)({ method: 'PUT', url: `/api/admin/commanders/${id}/password`, payload: { password } });
      expect((await put(admin, commander.userId, 'short')).statusCode).toBe(400);
      expect((await put(admin, commander.userId, ' '.repeat(12))).statusCode).toBe(400);
      expect((await put(admin, admin.userId)).statusCode).toBe(404);
      expect((await put(admin, '00000000-0000-4000-8000-000000000000')).statusCode).toBe(404);
      expect((await put(commander, commander.userId)).statusCode).toBe(403);
      expect((await put(await signInSearcher(ctx), commander.userId)).statusCode).toBe(403);
    });
  });
});
