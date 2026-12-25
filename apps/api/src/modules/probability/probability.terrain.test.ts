import { Mission, ProbabilityResponse } from '@trace/schemas';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { probabilityMaps } from '../../db/schema';
import { createTestApp, injectAs, resetDb, signInCommander, type TestContext } from '../../testing';
import { lkp, rallyPoint } from '../missions/fixtures';
import { loadMissionTerrain, type TerrainSources } from '../terrain/terrain.onDemand';
import { requestProbability } from './probability.request';

const flat = (pixel: number) => ({
  pixel,
  readWindow: async (_x: number, _y: number, w: number, h: number) => new Float32Array(w * h).fill(50),
});
const SOURCES: TerrainSources = { raster: { dem: flat(1 / 3600), landCover: flat(1 / 12000) }, osm: async () => [] };

describe('the probability map and the terrain of the mission (UC-S05)', { timeout: 120_000 }, () => {
  let ctx: TestContext;
  let inject: ReturnType<typeof injectAs>;
  let missionId: string;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(() => ctx.close());
  beforeEach(async () => {
    await resetDb(ctx.db);
    await ctx.db.execute(
      sql`truncate terrain_tiles, terrain_osm_chunks, terrain.roads, terrain.water restart identity`,
    );
    inject = injectAs(ctx, await signInCommander(ctx));
    const created = await inject({
      method: 'POST',
      url: '/api/missions',
      payload: { name: 'מסע', missingPerson: { name: 'נועם' }, rallyPoint, lkp },
    });
    missionId = Mission.parse(created.json()).id;
  });

  const read = async () =>
    ProbabilityResponse.parse((await inject({ method: 'GET', url: `/api/missions/${missionId}/probability` })).json());

  it('is made again with the terrain once the terrain is loaded, and the calculation time is recorded', async () => {
    await inject({
      method: 'PUT',
      url: `/api/missions/${missionId}/details`,
      payload: {
        name: 'מסע',
        missingPerson: { name: 'נועם', profile: { lpbCategory: 'hiker', terrainType: 'dry-mountain' } },
      },
    });
    expect((await read()).map).toMatchObject({ version: 1, terrain: 'missing' });

    await loadMissionTerrain(ctx.db, SOURCES, missionId, { pauseMs: 0 });
    await requestProbability(ctx.deps, missionId);

    const response = await read();
    expect(response.terrain).toBe('ready');
    expect(response.map).toMatchObject({ version: 2, terrain: 'ready' });
    const total =
      (response.map?.cells ?? []).reduce((sum, cell) => sum + cell.p, 0) + (response.map?.rowProbability ?? 1);
    expect(total).toBeCloseTo(1, 3);
    const [row] = await ctx.db
      .select({ ms: probabilityMaps.computeMs })
      .from(probabilityMaps)
      .orderBy(sql`version desc`)
      .limit(1);
    // A full calculation is allowed 10 seconds (the plan); this is the time with the terrain in the database.
    expect(row?.ms).toBeLessThan(10_000);
    process.stdout.write(`PROBABILITY_COMPUTE_MS=${row?.ms}\n`);
  });

  it('says that no distance table exists for a category the book gives no complete table for', async () => {
    await inject({
      method: 'PUT',
      url: `/api/missions/${missionId}/details`,
      payload: { name: 'מסע', missingPerson: { name: 'נועם', profile: { lpbCategory: 'aircraft' } } },
    });
    expect(await read()).toMatchObject({ status: 'missing_input', missing: ['distance_table'], map: null });
  });
});
