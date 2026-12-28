import { ApiError, AreaSplitResponse, Mission } from '@trace/schemas';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, injectAs, resetDb, signInCommander, signInSearcher, type TestContext } from '../../testing';
import { lkp, rallyPoint } from '../missions/fixtures';

describe('the smart split into search areas (decision 134)', { timeout: 60_000 }, () => {
  let ctx: TestContext;
  let inject: ReturnType<typeof injectAs>;
  let missionId: string;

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
  });

  const split = (payload: object) => inject({ method: 'POST', url: `/api/missions/${missionId}/area-split`, payload });
  const setProfile = () =>
    inject({
      method: 'PUT',
      url: `/api/missions/${missionId}/details`,
      payload: {
        name: 'מסע',
        missingPerson: { name: 'נועם', profile: { lpbCategory: 'hiker', terrainType: 'dry-mountain' } },
      },
    });

  it('says there is no map while the mission has no category', async () => {
    const res = await split({ level: 0.5 });
    expect(res.statusCode).toBe(200);
    expect(AreaSplitResponse.parse(res.json()).status).toBe('no_map');
  });

  it('proposes areas of a level, most worth searching first, and saves nothing', async () => {
    await setProfile();
    const res = await split({ level: 0.5, maxMinutes: 180 });
    expect(res.statusCode).toBe(200);
    const response = AreaSplitResponse.parse(res.json());
    expect(response.status).toBe('ready');
    expect(response.areas.length).toBeGreaterThan(0);
    expect(response.areas.map((area) => area.priority)).toEqual(response.areas.map((_, i) => i + 1));
    for (const area of response.areas) expect(area.polygon.coordinates[0]?.length).toBeGreaterThan(3);
    const list = await inject({ method: 'GET', url: `/api/missions/${missionId}/polygons` });
    expect(list.json()).toEqual([]);
  });

  it('makes no fewer areas for a shorter time per area (a coarse grid sets a floor)', async () => {
    await setProfile();
    const long = AreaSplitResponse.parse((await split({ level: 0.5, maxMinutes: 600 })).json());
    const short = AreaSplitResponse.parse((await split({ level: 0.5, maxMinutes: 60 })).json());
    expect(short.areas.length).toBeGreaterThanOrEqual(long.areas.length);
  });

  it('refuses a level that is not one of the map levels', async () => {
    await setProfile();
    const res = await split({ level: 0.6 });
    expect(res.statusCode).toBe(400);
    expect(ApiError.safeParse(res.json()).success).toBe(true);
  });

  it('is for the commander only', async () => {
    await setProfile();
    const searcher = injectAs(ctx, await signInSearcher(ctx));
    const res = await searcher({
      method: 'POST',
      url: `/api/missions/${missionId}/area-split`,
      payload: { level: 0.5 },
    });
    expect([401, 403, 404]).toContain(res.statusCode);
  });
});
