import { Mission, ProbabilityRecalculation } from '@trace/schemas';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { probabilityCells, probabilityMaps } from '../../db/schema';
import { createTestApp, injectAs, resetDb, signInCommander, type TestContext } from '../../testing';
import { lkp, rallyPoint } from '../missions/fixtures';
import { recalculateProbability } from './probability.recalculate';
import { refreshProbability } from './probability.service';

describe('a calculation asked for by hand', { timeout: 30_000 }, () => {
  let ctx: TestContext;
  let missionId: string;
  let inject: ReturnType<typeof injectAs>;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(() => ctx.close());
  beforeEach(async () => {
    await resetDb(ctx.db);
    inject = injectAs(ctx, await signInCommander(ctx));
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
  const press = () => inject({ method: 'POST', url: `/api/missions/${missionId}/probability/recalculate` });
  const outcomeOf = async () => ProbabilityRecalculation.parse((await press()).json()).outcome;

  it('says the result is the same, and makes no new version', async () => {
    expect(await outcomeOf()).toBe('unchanged');
    expect(await maps()).toHaveLength(1);
  });

  it('calls the map of a recent last known point the same moments later, with the time limit on it', async () => {
    await ctx.db.execute(sql`update lkp_points set observed_at = now() - interval '2 hours'`);
    await ctx.db.delete(probabilityMaps);
    await refreshProbability(ctx.deps, missionId);
    await ctx.db.execute(sql`update lkp_points set observed_at = observed_at - interval '5 seconds'`);
    expect(await outcomeOf()).toBe('unchanged');
    expect(await maps()).toHaveLength(1);
  });

  it('saves a new version when the result differs from the stored map', async () => {
    await ctx.db.update(probabilityCells).set({ pCurrent: 0 });
    expect(await outcomeOf()).toBe('updated');
    expect(await maps()).toHaveLength(2);
  });

  it('runs once for requests that arrive together', async () => {
    await ctx.db.update(probabilityCells).set({ pCurrent: 0 });
    const first = recalculateProbability(ctx.deps, missionId);
    expect(recalculateProbability(ctx.deps, missionId)).toBe(first);
    await first;
    expect(await maps()).toHaveLength(2);
  });

  it('is refused for an ended mission', async () => {
    await ctx.db.execute(sql`update missions set status = 'ended_located' where id = ${missionId}`);
    expect((await press()).statusCode).toBe(409);
  });
});
