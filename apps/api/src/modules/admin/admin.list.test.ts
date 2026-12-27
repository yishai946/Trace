import { AdminMissionPage } from '@trace/schemas';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { missions } from '../../db/schema';
import { createTestApp, injectAs, resetDb, signInAdmin, signInCommander, type TestContext } from '../../testing';
import { lkp, rallyPoint } from '../missions/fixtures';

describe('GET /api/admin/missions (UC-C30, decision 120)', () => {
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

  const open = async (admin: Awaited<ReturnType<typeof signInAdmin>>, commanderId: string, name: string) =>
    (
      await injectAs(
        ctx,
        admin,
      )({
        method: 'POST',
        url: '/api/admin/missions',
        payload: {
          name,
          missingPerson: { name: 'נועם אברהם', age: 74, description: 'מעיל חום' },
          rallyPoint,
          lkp,
          commanderId,
        },
      })
    ).json<{ id: string }>().id;

  it('lists the missions of every commander with their state, commander and last known point', async () => {
    const admin = await signInAdmin(ctx);
    const first = await signInCommander(ctx);
    const second = await signInCommander(ctx);
    const a = await open(admin, first.userId, 'מסע א');
    await open(admin, second.userId, 'מסע ב');
    await ctx.db.update(missions).set({ status: 'ended_located', endedAt: new Date() }).where(eq(missions.id, a));

    const res = await injectAs(ctx, admin)({ method: 'GET', url: '/api/admin/missions' });
    expect(res.statusCode).toBe(200);
    const page = AdminMissionPage.parse(res.json());
    expect(page.total).toBe(2);
    expect(page.items.map((m) => m.name).sort()).toEqual(['מסע א', 'מסע ב']);
    const ended = page.items.find((m) => m.id === a);
    expect(ended).toMatchObject({ status: 'ended_located', outcome: 'located', commander: { id: first.userId } });
    expect(ended?.lastKnownPoint?.position.coordinates).toEqual(lkp.position.coordinates);
    expect(page.items.find((m) => m.id !== a)?.outcome).toBeNull();
  });

  it('holds nothing about the missing person', async () => {
    const admin = await signInAdmin(ctx);
    await open(admin, (await signInCommander(ctx)).userId, 'מסע');
    const text = (await injectAs(ctx, admin)({ method: 'GET', url: '/api/admin/missions' })).body;
    for (const secret of ['נועם', 'מעיל', 'missingPerson', 'photo', 'participants', 'reports']) {
      expect(text).not.toContain(secret);
    }
  });

  it('filters by state, commander and date, and pages', async () => {
    const admin = await signInAdmin(ctx);
    const first = await signInCommander(ctx);
    const second = await signInCommander(ctx);
    const a = await open(admin, first.userId, 'א');
    await open(admin, first.userId, 'ב');
    await open(admin, second.userId, 'ג');
    await ctx.db
      .update(missions)
      .set({ status: 'paused', createdAt: new Date('2026-01-01') })
      .where(eq(missions.id, a));
    const get = async (query: string) =>
      AdminMissionPage.parse(
        (await injectAs(ctx, admin)({ method: 'GET', url: `/api/admin/missions${query}` })).json(),
      );
    expect((await get('?status=paused')).items.map((m) => m.id)).toEqual([a]);
    expect((await get(`?commanderId=${second.userId}`)).total).toBe(1);
    expect((await get('?to=2026-06-01T00:00:00Z')).items.map((m) => m.id)).toEqual([a]);
    expect((await get('?from=2026-06-01T00:00:00Z')).total).toBe(2);
    const page = await get('?limit=1&offset=1');
    expect(page.total).toBe(3);
    expect(page.items).toHaveLength(1);
  });

  it('answers an empty page when there are no missions', async () => {
    const admin = await signInAdmin(ctx);
    const page = AdminMissionPage.parse(
      (await injectAs(ctx, admin)({ method: 'GET', url: '/api/admin/missions' })).json(),
    );
    expect(page).toEqual({ items: [], total: 0 });
  });

  it('is closed to a commander', async () => {
    const commander = await signInCommander(ctx);
    const res = await ctx.app.inject({ method: 'GET', url: '/api/admin/missions', headers: commander.headers });
    expect(res.statusCode).toBe(403);
  });
});
