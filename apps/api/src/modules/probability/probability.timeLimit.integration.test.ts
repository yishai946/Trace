import { Mission } from '@trace/schemas';
import { desc, eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { probabilityMaps } from '../../db/schema';
import { createTestApp, injectAs, resetDb, signInCommander, type TestContext } from '../../testing';
import { lkp, rallyPoint } from '../missions/fixtures';
import { refreshProbability } from './probability.service';
import { refreshTimeLimitedMaps } from './probability.timeLimit';

describe('a map that follows the time since the last known point (decision 132)', { timeout: 30_000 }, () => {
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

  const basisOfLatest = async () => {
    const [row] = await ctx.db
      .select({ version: probabilityMaps.version, basis: probabilityMaps.basis })
      .from(probabilityMaps)
      .where(eq(probabilityMaps.missionId, missionId))
      .orderBy(desc(probabilityMaps.version))
      .limit(1);
    return { version: row?.version ?? 0, timeLimit: row?.basis?.timeLimit ?? null };
  };
  const observedMinutesAgo = (minutes: number) =>
    ctx.db.execute(
      sql`update lkp_points set observed_at = now() - make_interval(mins => ${minutes}) where mission_id = ${missionId}`,
    );

  it('cuts the map by the time, opens it as time passes, stops when the range is passed and then leaves it alone', async () => {
    await observedMinutesAgo(30);
    expect(await refreshProbability(ctx.deps, missionId)).toBe('saved');
    const first = await basisOfLatest();
    expect(first.timeLimit).toMatchObject({ speedKmh: 6, active: true, origin: 'estimate' });
    expect(first.timeLimit?.reachMeters).toBeCloseTo(3000, -1);

    expect(await refreshTimeLimitedMaps(ctx.deps)).toBe(0); // the same step: nothing new
    expect((await basisOfLatest()).version).toBe(first.version);

    await observedMinutesAgo(180);
    expect(await refreshTimeLimitedMaps(ctx.deps)).toBe(1);
    const later = await basisOfLatest();
    expect(later.version).toBe(first.version + 1);
    expect(later.timeLimit?.reachMeters).toBeGreaterThan(17000);

    await observedMinutesAgo(60 * 24 * 100);
    await refreshTimeLimitedMaps(ctx.deps);
    expect((await basisOfLatest()).timeLimit).toBeNull();
    const done = (await basisOfLatest()).version;
    expect(await refreshTimeLimitedMaps(ctx.deps)).toBe(0);
    expect((await basisOfLatest()).version).toBe(done);
  });

  it('puts no limit on a category that does not walk', async () => {
    await ctx.db.execute(sql`update missions set lpb_category = 'vehicle' where id = ${missionId}`);
    await observedMinutesAgo(30);
    await refreshProbability(ctx.deps, missionId);
    expect((await basisOfLatest()).timeLimit).toBeNull();
  });
});
