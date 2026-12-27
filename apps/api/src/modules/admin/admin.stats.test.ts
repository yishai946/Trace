import { AdminStats } from '@trace/schemas';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { missions } from '../../db/schema';
import { createTestApp, injectAs, resetDb, signInAdmin, signInCommander, type TestContext } from '../../testing';
import { lkp, rallyPoint } from '../missions/fixtures';

describe('GET /api/admin/stats (UC-C30, decision 121)', () => {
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

  const stats = async (admin: Awaited<ReturnType<typeof signInAdmin>>, query = '') =>
    AdminStats.parse((await injectAs(ctx, admin)({ method: 'GET', url: `/api/admin/stats${query}` })).json());

  it('answers zeros without missions', async () => {
    const result = await stats(await signInAdmin(ctx));
    expect(result).toMatchObject({ total: 0, averageDurationMinutes: null, sosAlerts: 0, categories: [] });
  });

  it('counts missions by state with the known numbers, and filters by date', async () => {
    const admin = await signInAdmin(ctx);
    const commander = await signInCommander(ctx);
    const open = async (name: string) =>
      (
        await injectAs(
          ctx,
          admin,
        )({
          method: 'POST',
          url: '/api/admin/missions',
          payload: { name, rallyPoint, lkp, commanderId: commander.userId, missingPerson: { name: 'סודי' } },
        })
      ).json<{ id: string }>().id;
    const a = await open('א');
    const b = await open('ב');
    await open('ג');
    const start = new Date('2026-01-01T10:00:00Z');
    await ctx.db
      .update(missions)
      .set({
        status: 'ended_located',
        createdAt: start,
        endedAt: new Date('2026-01-01T12:00:00Z'),
        lpbCategory: 'hiker',
      })
      .where(eq(missions.id, a));
    await ctx.db.update(missions).set({ status: 'paused', lpbCategory: 'hiker' }).where(eq(missions.id, b));

    const all = await stats(admin);
    expect(all.total).toBe(3);
    expect(all.byStatus).toEqual({ active: 1, paused: 1, ended_located: 1, ended_stopped: 0 });
    expect(all.averageDurationMinutes).toBe(120);
    expect(all.categories).toEqual([
      { category: 'hiker', count: 2 },
      { category: null, count: 1 },
    ]);
    expect((await stats(admin, '?to=2026-06-01T00:00:00Z')).total).toBe(1);
    expect((await stats(admin, '?from=2026-06-01T00:00:00Z')).total).toBe(2);
    expect(JSON.stringify(all)).not.toContain('סודי');
  });

  it('is closed to a commander', async () => {
    const commander = await signInCommander(ctx);
    const res = await ctx.app.inject({ method: 'GET', url: '/api/admin/stats', headers: commander.headers });
    expect(res.statusCode).toBe(403);
  });
});
