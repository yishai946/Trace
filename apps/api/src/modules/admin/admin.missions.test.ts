import { AdminMissionRef, Mission } from '@trace/schemas';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { missions } from '../../db/schema';
import { createTestApp, injectAs, resetDb, signInAdmin, signInCommander, type TestContext } from '../../testing';
import { lkp, rallyPoint } from '../missions/fixtures';

const missingPerson = { name: 'נועם אברהם', age: 74, description: 'מעיל חום' };

describe('an admin creates a mission and gives it to a commander (UC-C02, decisions 118 to 122)', () => {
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

  const create = async (admin: Awaited<ReturnType<typeof signInAdmin>>, commanderId: string) =>
    injectAs(
      ctx,
      admin,
    )({
      method: 'POST',
      url: '/api/admin/missions',
      payload: { name: 'מסע 0412', missingPerson, rallyPoint, lkp, commanderId },
    });

  it('opens an active mission that belongs to the chosen commander and not to another', async () => {
    const admin = await signInAdmin(ctx);
    const commander = await signInCommander(ctx);
    const other = await signInCommander(ctx);
    const res = await create(admin, commander.userId);
    expect(res.statusCode).toBe(201);
    const ref = AdminMissionRef.parse(res.json());
    expect(ref).toMatchObject({ name: 'מסע 0412', status: 'active', commanderId: commander.userId });

    const read = (user: typeof commander, url: string) => injectAs(ctx, user)({ method: 'GET', url });
    expect((await read(commander, `/api/missions/${ref.id}`)).statusCode).toBe(200);
    expect((await read(other, `/api/missions/${ref.id}`)).statusCode).toBe(404);
    const [row] = await ctx.db.select({ createdBy: missions.createdBy }).from(missions).where(eq(missions.id, ref.id));
    expect(row?.createdBy).toBe(admin.userId);
  });

  it('shows the admin none of the missing person details, on creation or afterwards', async () => {
    const admin = await signInAdmin(ctx);
    const commander = await signInCommander(ctx);
    const res = await create(admin, commander.userId);
    expect(JSON.stringify(res.json())).not.toContain('נועם');
    expect(Object.keys(res.json()).sort()).toEqual(['commanderId', 'id', 'joinCode', 'name', 'status']);
    const asMission = await injectAs(ctx, admin)({ method: 'GET', url: `/api/missions/${res.json().id}` });
    expect(asMission.statusCode).toBe(403);
  });

  it('accepts only a commander as the one who runs it', async () => {
    const admin = await signInAdmin(ctx);
    const otherAdmin = await signInAdmin(ctx);
    for (const commanderId of [admin.userId, otherAdmin.userId, '00000000-0000-4000-8000-000000000001']) {
      expect((await create(admin, commanderId)).statusCode).toBe(400);
    }
    expect((await create(admin, 'not-an-id')).statusCode).toBe(400);
  });

  it('keeps a commander from creating one', async () => {
    const commander = await signInCommander(ctx);
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/admin/missions',
      headers: commander.headers,
      payload: { name: 'מסע', rallyPoint, lkp, commanderId: commander.userId },
    });
    expect(res.statusCode).toBe(403);
  });

  it('takes the photo of a mission the admin created and gives nothing back', async () => {
    const admin = await signInAdmin(ctx);
    const other = await signInAdmin(ctx);
    const commander = await signInCommander(ctx);
    const { id } = (await create(admin, commander.userId)).json();
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64',
    );
    const send = (who: typeof admin) =>
      ctx.app.inject({
        method: 'PUT',
        url: `/api/admin/missions/${id}/photo`,
        headers: { ...who.headers, 'content-type': 'image/png' },
        payload: png,
      });
    expect((await send(other)).statusCode).toBe(404);
    const res = await send(admin);
    expect(res.statusCode).toBe(204);
    expect(res.body).toBe('');
    const seen = Mission.parse((await injectAs(ctx, commander)({ method: 'GET', url: `/api/missions/${id}` })).json());
    expect(seen.missingPerson.photoUrl).not.toBeNull();
  });

  it('hands a mission to another commander, who gets it while the first loses it', async () => {
    const admin = await signInAdmin(ctx);
    const first = await signInCommander(ctx);
    const second = await signInCommander(ctx);
    const { id } = (await create(admin, first.userId)).json();
    const res = await injectAs(
      ctx,
      admin,
    )({
      method: 'PUT',
      url: `/api/admin/missions/${id}/commander`,
      payload: { commanderId: second.userId },
    });
    expect(res.statusCode).toBe(200);
    expect(AdminMissionRef.parse(res.json()).commanderId).toBe(second.userId);
    const read = (user: typeof first) => injectAs(ctx, user)({ method: 'GET', url: `/api/missions/${id}` });
    expect((await read(first)).statusCode).toBe(404);
    expect((await read(second)).statusCode).toBe(200);
    const bad = await injectAs(
      ctx,
      admin,
    )({
      method: 'PUT',
      url: `/api/admin/missions/${id}/commander`,
      payload: { commanderId: admin.userId },
    });
    expect(bad.statusCode).toBe(400);
  });

  it('refuses to change the commander or the photo of an ended mission', async () => {
    const admin = await signInAdmin(ctx);
    const first = await signInCommander(ctx);
    const second = await signInCommander(ctx);
    const { id } = (await create(admin, first.userId)).json();
    await ctx.db.update(missions).set({ status: 'ended_stopped' }).where(eq(missions.id, id));
    const swap = await injectAs(
      ctx,
      admin,
    )({
      method: 'PUT',
      url: `/api/admin/missions/${id}/commander`,
      payload: { commanderId: second.userId },
    });
    expect(swap.statusCode).toBe(409);
    const photo = await ctx.app.inject({
      method: 'PUT',
      url: `/api/admin/missions/${id}/photo`,
      headers: { ...admin.headers, 'content-type': 'image/png' },
      payload: Buffer.from('iVBORw0KGgo=', 'base64'),
    });
    expect([409, 415]).toContain(photo.statusCode);
  });

  it('answers 404 for a mission that does not exist', async () => {
    const admin = await signInAdmin(ctx);
    const commander = await signInCommander(ctx);
    const res = await injectAs(
      ctx,
      admin,
    )({
      method: 'PUT',
      url: '/api/admin/missions/00000000-0000-4000-8000-000000000002/commander',
      payload: { commanderId: commander.userId },
    });
    expect(res.statusCode).toBe(404);
  });
});
