import { GroundType, Mission } from '@trace/schemas';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, injectAs, resetDb, signInCommander, type TestContext } from '../../testing';
import { lkp, rallyPoint } from '../missions/fixtures';
import { readInputs } from '../probability/probability.inputs';
import { loadMissionTerrain, type TerrainSources } from './terrain.onDemand';

const constant = (pixel: number, value: number) => ({
  pixel,
  readWindow: async (_x: number, _y: number, w: number, h: number) => new Float32Array(w * h).fill(value),
});
const sourcesOf = (landCover: number): TerrainSources => ({
  raster: { dem: constant(1 / 3600, 100), landCover: constant(1 / 12000, landCover) },
  osm: async () => [],
});

describe('the ground type worked out from the last known point (decision 127)', { timeout: 120_000 }, () => {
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

  const ground = async () =>
    GroundType.parse((await inject({ method: 'GET', url: `/api/missions/${missionId}/ground-type` })).json());

  it('is nothing while the terrain is not loaded', async () => {
    expect(await ground()).toEqual({ inferred: null, reason: null });
    expect((await readInputs(ctx.db, missionId))?.terrainType).toBeNull();
  });

  it('is urban where the surroundings are built up, and flat where they are not, once the terrain is loaded', async () => {
    await loadMissionTerrain(ctx.db, sourcesOf(50), missionId, { pauseMs: 0 });
    expect(await ground()).toMatchObject({ inferred: 'urban' });
    expect((await readInputs(ctx.db, missionId))?.terrainType).toBe('urban');

    await ctx.db.execute(sql`truncate terrain_tiles restart identity`);
    await loadMissionTerrain(ctx.db, sourcesOf(10), missionId, { pauseMs: 0 });
    const flat = await ground();
    expect(flat.inferred).toMatch(/-flat$/);
    expect(flat.reason).toContain('הפרש גובה');
  });

  it('gives way to the ground type the commander chose', async () => {
    await loadMissionTerrain(ctx.db, sourcesOf(50), missionId, { pauseMs: 0 });
    await inject({
      method: 'PUT',
      url: `/api/missions/${missionId}/details`,
      payload: { name: 'מסע', missingPerson: { name: 'נועם', profile: { terrainType: 'dry-mountain' } } },
    });
    expect((await readInputs(ctx.db, missionId))?.terrainType).toBe('dry-mountain');
  });

  it('is for members of the mission only', async () => {
    const stranger = injectAs(ctx, await signInCommander(ctx));
    expect((await stranger({ method: 'GET', url: `/api/missions/${missionId}/ground-type` })).statusCode).toBe(404);
  });
});
