import { Mission, TerrainStatus } from '@trace/schemas';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, injectAs, resetDb, signInCommander, signInSearcher, type TestContext } from '../../testing';
import { lkp, rallyPoint } from '../missions/fixtures';
import { DEFAULT_RADIUS95_METERS, radiusOfCategory } from './terrain.mission';
import { findLease } from './terrain.lease';
import { loadMissionTerrain, type TerrainSources } from './terrain.onDemand';

let ctx: TestContext;
let queued: string[];
let inject: ReturnType<typeof injectAs>;

const ring = [
  [35.0, 31.0],
  [35.01, 31.0],
  [35.01, 31.01],
  [35.0, 31.0],
];
const flat = (pixel: number) => ({
  pixel,
  readWindow: async (_x: number, _y: number, w: number, h: number) => new Float32Array(w * h).fill(50),
});
const SOURCES: TerrainSources = { raster: { dem: flat(1 / 3600), landCover: flat(1 / 12000) }, osm: async () => [] };

beforeAll(async () => {
  ctx = await createTestApp();
  ctx.deps.terrainScheduler = {
    schedule: async (missionId) => {
      queued.push(missionId);
    },
  };
});
afterAll(() => ctx.close());
beforeEach(async () => {
  await resetDb(ctx.db);
  await ctx.db.execute(sql`truncate terrain_tiles, terrain_osm_chunks, terrain.roads, terrain.water restart identity`);
  queued = [];
  inject = injectAs(ctx, await signInCommander(ctx));
});

const createMission = async () =>
  Mission.parse(
    (await inject({ method: 'POST', url: '/api/missions', payload: { name: 'מסע', rallyPoint, lkp } })).json(),
  );
const status = async (missionId: string) =>
  TerrainStatus.parse((await inject({ method: 'GET', url: `/api/missions/${missionId}/terrain` })).json());

// The default radius loads a box of about 75 by 75 km, which takes a few seconds on a busy machine.
describe('the terrain of a mission', { timeout: 60_000 }, () => {
  it('is requested when the mission is created, and loaded in the background', async () => {
    const mission = await createMission();
    expect(queued).toEqual([mission.id]);
    expect(await status(mission.id)).toEqual({ status: 'pending', error: null });
    await loadMissionTerrain(ctx.db, SOURCES, mission.id, { pauseMs: 0 });
    expect(await status(mission.id)).toEqual({ status: 'ready', error: null });
  });

  it('opens the mission even when the queue is down, and says the terrain is missing', async () => {
    ctx.deps.terrainScheduler = {
      schedule: async () => {
        throw new Error('queue down');
      },
    };
    const response = await inject({ method: 'POST', url: '/api/missions', payload: { name: 'מסע', rallyPoint, lkp } });
    expect(response.statusCode).toBe(201);
    expect(await status(Mission.parse(response.json()).id)).toMatchObject({
      status: 'failed',
      error: expect.stringContaining('queue down'),
    });
    ctx.deps.terrainScheduler = { schedule: async (id) => void queued.push(id) };
  });

  it('grows to hold a search area drawn far from the heat map, and loads only what is new', async () => {
    const mission = await createMission();
    await loadMissionTerrain(ctx.db, SOURCES, mission.id, { pauseMs: 0 });
    queued = [];
    await inject({
      method: 'POST',
      url: `/api/missions/${mission.id}/polygons`,
      payload: { name: 'רחוק', geometry: { type: 'Polygon', coordinates: [ring] } },
    });
    expect(queued).toEqual([mission.id]);
    const lease = await findLease(ctx.db, mission.id);
    expect(lease).toMatchObject({ status: 'pending' });
    expect(lease?.south).toBeLessThan(31.0);
    expect(lease?.west).toBeLessThan(35.0);
  });

  it('reaches as far as the missing person category needs, and grows when the category changes', async () => {
    const withCategory = async (category: string | null) =>
      Mission.parse(
        (
          await inject({
            method: 'POST',
            url: '/api/missions',
            payload: { name: 'מסע', rallyPoint, lkp, missingPerson: { profile: { lpbCategory: category } } },
          })
        ).json(),
      );
    const widthOf = async (missionId: string) => {
      const lease = await findLease(ctx.db, missionId);
      return lease ? lease.east - lease.west : 0;
    };
    expect(radiusOfCategory(null)).toBe(DEFAULT_RADIUS95_METERS);
    expect(radiusOfCategory('not-a-category')).toBe(DEFAULT_RADIUS95_METERS);
    expect(radiusOfCategory('child-1-3')).toBe(10_800);

    const child = await withCategory('child-1-3');
    const unknown = await withCategory(null);
    expect(await widthOf(child.id)).toBeLessThan(await widthOf(unknown.id));

    await loadMissionTerrain(ctx.db, SOURCES, child.id, { pauseMs: 0 });
    queued = [];
    const before = await widthOf(child.id);
    const res = await inject({
      method: 'PUT',
      url: `/api/missions/${child.id}/details`,
      payload: { name: 'מסע', missingPerson: { profile: { lpbCategory: 'camper' } } },
    });
    expect(res.statusCode).toBe(200);
    expect(queued).toEqual([child.id]);
    expect(await widthOf(child.id)).toBeGreaterThan(before);

    queued = [];
    await inject({
      method: 'PUT',
      url: `/api/missions/${child.id}/details`,
      payload: { name: 'מסע', missingPerson: { profile: { lpbCategory: 'camper', mobility: 'full' } } },
    });
    expect(queued).toEqual([]);
  });

  it('is not loaded again by a change that the loaded area already covers', async () => {
    const mission = await createMission();
    await loadMissionTerrain(ctx.db, SOURCES, mission.id, { pauseMs: 0 });
    queued = [];
    await inject({
      method: 'POST',
      url: `/api/missions/${mission.id}/polygons`,
      payload: {
        name: 'קרוב',
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [35.136, 31.768],
              [35.138, 31.768],
              [35.138, 31.77],
              [35.136, 31.768],
            ],
          ],
        },
      },
    });
    expect(queued).toEqual([]);
  });

  it('is deleted when the mission ends', async () => {
    const mission = await createMission();
    await loadMissionTerrain(ctx.db, SOURCES, mission.id, { pauseMs: 0 });
    const [before] = await ctx.db.execute<{ n: string }>(sql`select count(*) as n from terrain_tiles`);
    expect(Number(before?.n)).toBeGreaterThan(0);
    const stopped = await inject({
      method: 'POST',
      url: `/api/missions/${mission.id}/stop`,
      payload: { reason: 'other', note: 'x' },
    });
    expect(stopped.statusCode).toBe(200);
    const [after] = await ctx.db.execute<{ n: string }>(sql`select count(*) as n from terrain_tiles`);
    expect(Number(after?.n)).toBe(0);
    expect(await status(mission.id)).toEqual({ status: 'none', error: null });
  });

  it('is shown to the commander and the searchers of the mission only, and retried by the commander only', async () => {
    const mission = await createMission();
    const outsider = injectAs(ctx, await signInSearcher(ctx));
    expect(
      (await outsider({ method: 'GET', url: `/api/missions/${mission.id}/terrain` })).statusCode,
    ).toBeGreaterThanOrEqual(403);
    expect(
      (await outsider({ method: 'POST', url: `/api/missions/${mission.id}/terrain/retry` })).statusCode,
    ).toBeGreaterThanOrEqual(403);
    queued = [];
    expect((await inject({ method: 'POST', url: `/api/missions/${mission.id}/terrain/retry` })).statusCode).toBe(200);
    expect(queued).toEqual([mission.id]);
  });
});
