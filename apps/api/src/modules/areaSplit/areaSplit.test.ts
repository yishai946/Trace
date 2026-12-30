import { ApiError, AreaSplitResponse, Mission } from '@trace/schemas';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { sql } from 'drizzle-orm';
import { terrainLeases } from '../../db/schema';
import { createTestApp, injectAs, resetDb, signInCommander, signInSearcher, type TestContext } from '../../testing';
import { lkp, rallyPoint } from '../missions/fixtures';
import { loadMissionTerrain, type TerrainSources } from '../terrain/terrain.onDemand';

const flat = (pixel: number) => ({
  pixel,
  readWindow: async (_x: number, _y: number, w: number, h: number) => new Float32Array(w * h).fill(50),
});
const SOURCES: TerrainSources = { raster: { dem: flat(1 / 3600), landCover: flat(1 / 12000) }, osm: async () => [] };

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
    await ctx.db.execute(sql`truncate terrain_tiles, terrain_osm_chunks restart identity`);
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

  const unmappedShares = async () =>
    AreaSplitResponse.parse((await split({ level: 0.5 })).json()).areas.map((area) => area.unmappedShare);

  it('says which areas have no terrain data: all of them before the terrain is loaded, none once it is', async () => {
    await setProfile();
    expect(new Set(await unmappedShares())).toEqual(new Set([1]));
    await loadMissionTerrain(ctx.db, SOURCES, missionId, { pauseMs: 0 });
    expect(new Set(await unmappedShares())).toEqual(new Set([0]));
  });

  it('marks the ground outside the loaded area, and everything while a load is not done', async () => {
    await setProfile();
    await loadMissionTerrain(ctx.db, SOURCES, missionId, { pauseMs: 0 });
    for (const status of ['pending', 'failed'] as const) {
      await ctx.db.update(terrainLeases).set({ status });
      expect(new Set(await unmappedShares())).toEqual(new Set([1]));
    }
    await ctx.db.update(terrainLeases).set({ status: 'ready', north: sql`south + 0.0001` });
    expect(new Set(await unmappedShares())).toEqual(new Set([1]));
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
