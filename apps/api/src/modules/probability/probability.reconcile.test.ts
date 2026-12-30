import { Mission } from '@trace/schemas';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { probabilityMaps } from '../../db/schema';
import { createTestApp, injectAs, resetDb, signInCommander, type TestContext } from '../../testing';
import { lkp, rallyPoint } from '../missions/fixtures';
import { requestMissingMaps } from './probability.reconcile';
import { recordFailure, refreshProbability } from './probability.service';
import { inputsKeyOf, readInputs } from './probability.inputs';
import { readProbability } from './probability.read';

describe('a mission whose map was never made', { timeout: 30_000 }, () => {
  let ctx: TestContext;
  let missionId: string;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(() => ctx.close());
  beforeEach(async () => {
    await resetDb(ctx.db);
    const inject = injectAs(ctx, await signInCommander(ctx));
    const created = await inject({
      method: 'POST',
      url: '/api/missions',
      payload: { name: 'מסע', missingPerson: { name: 'נועם' }, rallyPoint, lkp },
    });
    missionId = Mission.parse(created.json()).id;
    await inject({
      method: 'PUT',
      url: `/api/missions/${missionId}/details`,
      payload: {
        name: 'מסע',
        missingPerson: { name: 'נועם', profile: { lpbCategory: 'hiker', terrainType: 'temperate-mountain' } },
      },
    });
  });

  const maps = () => ctx.db.select().from(probabilityMaps).where(eq(probabilityMaps.missionId, missionId));

  it('leaves a mission with a current map alone', async () => {
    expect(await maps()).toHaveLength(1);
    expect(await requestMissingMaps(ctx.deps)).toBe(0);
    expect(await maps()).toHaveLength(1);
  });

  it('asks for the map when the request was lost, once', async () => {
    await ctx.db.delete(probabilityMaps).where(eq(probabilityMaps.missionId, missionId));
    expect(await requestMissingMaps(ctx.deps)).toBe(1);
    expect(await maps()).toHaveLength(1);
    expect(await requestMissingMaps(ctx.deps)).toBe(0);
  });

  it('asks again when the map no longer matches the inputs', async () => {
    await ctx.db.update(probabilityMaps).set({ inputsKey: 'old' }).where(eq(probabilityMaps.missionId, missionId));
    expect(await requestMissingMaps(ctx.deps)).toBe(1);
    expect((await maps()).some((map) => map.inputsKey !== 'old')).toBe(true);
  });

  it('saves one version when two checks calculate the same inputs at once', async () => {
    await ctx.db.update(probabilityMaps).set({ inputsKey: 'old' }).where(eq(probabilityMaps.missionId, missionId));
    const outcomes = await Promise.all([
      refreshProbability(ctx.deps, missionId),
      refreshProbability(ctx.deps, missionId),
    ]);
    expect(outcomes.sort()).toEqual(['saved', 'stale']);
    expect(await maps()).toHaveLength(2);
  });

  it('does not repeat an attempt that failed for the same inputs', async () => {
    await ctx.db.delete(probabilityMaps).where(eq(probabilityMaps.missionId, missionId));
    const inputs = await readInputs(ctx.db, missionId);
    if (!inputs) throw new Error('mission not found');
    await recordFailure(ctx.db, missionId, inputs, new Error('boom'));
    expect(await requestMissingMaps(ctx.deps)).toBe(0);
    expect(await maps()).toHaveLength(1);
  });

  it('neither waits for nor asks for a map when only time has passed since it was made', async () => {
    // Hours pass: the last known point and the map are both that much older.
    await ctx.db.execute(sql`update lkp_points set observed_at = now() - interval '1 minute'`);
    await refreshProbability(ctx.deps, missionId);
    await ctx.db.execute(sql`update lkp_points set observed_at = observed_at - interval '3 hours'`);
    await ctx.db.execute(sql`update probability_maps set created_at = created_at - interval '3 hours'`);
    const made = (await maps()).length;
    const inputs = await readInputs(ctx.db, missionId);
    const latest = (await maps()).at(-1);
    expect(inputs && inputsKeyOf(inputs)).not.toBe(latest?.inputsKey);
    expect((await readProbability(ctx.db, missionId)).status).toBe('ready');
    expect(await requestMissingMaps(ctx.deps)).toBe(0);
    expect(await maps()).toHaveLength(made);
  });

  it('asks again when a map made with no time limit now has one', async () => {
    // The last known point was stamped just ahead of the server's clock, so the map was made with no limit.
    await ctx.db.execute(sql`update lkp_points set observed_at = now() + interval '30 seconds'`);
    await ctx.db.delete(probabilityMaps).where(eq(probabilityMaps.missionId, missionId));
    await refreshProbability(ctx.deps, missionId);
    await ctx.db.execute(sql`update lkp_points set observed_at = observed_at - interval '3 hours'`);
    await ctx.db.execute(sql`update probability_maps set created_at = created_at - interval '3 hours'`);
    expect((await readProbability(ctx.db, missionId)).status).toBe('pending');
    expect(await requestMissingMaps(ctx.deps)).toBe(1);
  });

  it('leaves an ended mission alone', async () => {
    await ctx.db.delete(probabilityMaps).where(eq(probabilityMaps.missionId, missionId));
    await ctx.db.execute(sql`update missions set status = 'ended_located' where id = ${missionId}`);
    expect(await requestMissingMaps(ctx.deps)).toBe(0);
  });
});
