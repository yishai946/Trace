import { Mission } from '@trace/schemas';
import { desc, eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { probabilityMaps } from '../../db/schema';
import { createTestApp, injectAs, resetDb, signInCommander, type TestContext } from '../../testing';
import { lkp, rallyPoint } from '../missions/fixtures';
import { refreshOutdatedMaps } from './probability.outdated';

describe('maps made with older parameters', { timeout: 30_000 }, () => {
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

  const latest = async () => {
    const [row] = await ctx.db
      .select({ version: probabilityMaps.version })
      .from(probabilityMaps)
      .where(eq(probabilityMaps.missionId, missionId))
      .orderBy(desc(probabilityMaps.version))
      .limit(1);
    return row?.version ?? 0;
  };

  it('makes the map again once, and leaves a map of the current parameters alone', async () => {
    expect(await latest()).toBe(1);
    expect(await refreshOutdatedMaps(ctx.deps)).toBe(0);
    await ctx.db.execute(
      sql`update probability_maps set basis = jsonb_set(basis, '{parametersVersion}', '"old"') where mission_id = ${missionId}`,
    );
    expect(await refreshOutdatedMaps(ctx.deps)).toBe(1);
    expect(await latest()).toBe(2);
    expect(await refreshOutdatedMaps(ctx.deps)).toBe(0);
    expect(await latest()).toBe(2);
  });
});
