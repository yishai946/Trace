import { isInsidePolygon } from '@trace/geo';
import { Mission, MissionPolygon, PolygonTerrainList } from '@trace/schemas';
import { sql } from 'drizzle-orm';
import type { Polygon } from 'geojson';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, injectAs, resetDb, signInCommander, signInSearcher, type TestContext } from '../../testing';
import { bbox, sources } from '../terrain/rasterFixtures';
import { importTerrain } from '../terrain/terrain.import';
import { samplePointsOf, summarizeTerrain } from './polygons.terrain';

const square = (west: number, south: number, size: number): Polygon => ({
  type: 'Polygon',
  coordinates: [
    [
      [west, south],
      [west + size, south],
      [west + size, south + size],
      [west, south + size],
      [west, south],
    ],
  ],
});
// The fixture block has trees in its west half and built-up ground in its east half, rising gently to the east.
const WEST = square(35.002, 31.99, 0.004);
const EAST = square(35.026, 31.99, 0.004);
const ELSEWHERE = square(35.5, 31.5, 0.004);

describe('the terrain of the polygons (UC-C26)', { timeout: 60_000 }, () => {
  let ctx: TestContext;
  let commander: ReturnType<typeof injectAs>;
  let missionId: string;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(() => ctx.close());
  beforeEach(async () => {
    await resetDb(ctx.db);
    await ctx.db.execute(sql`truncate terrain_tiles restart identity`);
    commander = injectAs(ctx, await signInCommander(ctx));
    const mission = await commander({
      method: 'POST',
      url: '/api/missions',
      payload: {
        name: 'מסע',
        rallyPoint: { type: 'Point', coordinates: [35.003, 31.98] },
        lkp: { position: { type: 'Point', coordinates: [35.004, 31.981] }, observedAt: '2026-10-03T13:05:00+03:00' },
      },
    });
    missionId = Mission.parse(mission.json()).id;
  });

  const draw = async (geometry: Polygon) =>
    MissionPolygon.parse(
      (await commander({ method: 'POST', url: `/api/missions/${missionId}/polygons`, payload: { geometry } })).json(),
    );
  const read = async () => {
    const res = await commander({ method: 'GET', url: `/api/missions/${missionId}/polygon-terrain` });
    expect(res.statusCode).toBe(200);
    return PolygonTerrainList.parse(res.json());
  };

  it('gives the steepness and the main land cover of each polygon', async () => {
    await importTerrain(ctx.db, sources, { bbox });
    const west = await draw(WEST);
    const east = await draw(EAST);
    const terrain = await read();
    const of = (id: string) => terrain.find((t) => t.polygonId === id);
    expect(of(west.id)?.landCover).toBe('tree');
    expect(of(east.id)?.landCover).toBe('built');
    for (const t of [of(west.id), of(east.id)]) {
      expect(t?.slope?.meanDeg).toBeGreaterThan(1);
      expect(t?.slope?.meanDeg).toBeLessThan(10);
      expect(t?.slope?.maxDeg).toBeGreaterThanOrEqual(t?.slope?.meanDeg ?? 0);
    }
  });

  it('reads the tiles again only after the polygon or the loaded terrain changes', async () => {
    await importTerrain(ctx.db, sources, { bbox });
    const west = await draw(WEST);
    await ctx.db.execute(sql`
      insert into terrain_leases (mission_id, west, south, east, north, status)
      values (${missionId}, 35, 31.98, 35.04, 32, 'ready')
      on conflict (mission_id) do update set status = 'ready'`);
    const first = await read();
    expect(first).toEqual([expect.objectContaining({ polygonId: west.id, landCover: 'tree' })]);
    await ctx.db.execute(sql`truncate terrain_tiles restart identity`);
    expect(await read()).toEqual(first);

    await ctx.db.execute(sql`update terrain_leases set updated_at = now() + interval '1 second'`);
    expect(await read()).toEqual([{ polygonId: west.id, slope: null, landCover: null }]);
    await importTerrain(ctx.db, sources, { bbox });
    // Nothing was loaded anew, so the same shape still has its answer; a new shape is read from the tiles.
    const moved = await commander({
      method: 'PATCH',
      url: `/api/missions/${missionId}/polygons/${west.id}`,
      payload: { geometry: EAST },
    });
    expect(moved.statusCode).toBe(200);
    await ctx.db.execute(sql`update terrain_leases set status = 'ready'`);
    expect(await read()).toEqual([expect.objectContaining({ polygonId: west.id, landCover: 'built' })]);
  });

  it('has nothing for a polygon outside the loaded terrain, and for a mission without terrain', async () => {
    const polygon = await draw(WEST);
    expect(await read()).toEqual([{ polygonId: polygon.id, slope: null, landCover: null }]);
    await importTerrain(ctx.db, sources, { bbox });
    const away = await draw(ELSEWHERE);
    expect((await read()).find((t) => t.polygonId === away.id)).toEqual({
      polygonId: away.id,
      slope: null,
      landCover: null,
    });
  });

  it('is empty without polygons, and for commanders only', async () => {
    expect(await read()).toEqual([]);
    const searcher = injectAs(ctx, await signInSearcher(ctx));
    const res = await searcher({ method: 'GET', url: `/api/missions/${missionId}/polygon-terrain` });
    expect(res.statusCode).toBeGreaterThanOrEqual(400);
    const unknown = await commander({
      method: 'GET',
      url: '/api/missions/00000000-0000-4000-8000-000000000000/polygon-terrain',
    });
    expect(unknown.statusCode).toBe(404);
  });
});

describe('samplePointsOf and summarizeTerrain', () => {
  it('samples inside the polygon, and falls back to a point inside a thin shape', () => {
    const points = samplePointsOf(WEST);
    expect(points.length).toBeGreaterThan(100);
    expect(points.length).toBeLessThanOrEqual(400);
    // An L whose two thin arms are narrower than the gap between sample points.
    const thin: Polygon = {
      type: 'Polygon',
      coordinates: [
        [
          [35, 32],
          [35.1, 32],
          [35.1, 32.001],
          [35.001, 32.001],
          [35.001, 32.1],
          [35, 32.1],
          [35, 32],
        ],
      ],
    };
    const [only, ...rest] = samplePointsOf(thin);
    expect(rest).toEqual([]);
    expect(only && isInsidePolygon(only, thin)).toBe(true);
  });

  it('takes the mean and the steepest slope and the most common cover, ignoring missing data', () => {
    const at = (slopeDeg: number | null, landCover: 'tree' | 'grass' | null) => ({
      elevationM: null,
      slopeDeg,
      landCover,
    });
    expect(summarizeTerrain('p', [at(10, 'tree'), at(20, 'tree'), at(null, 'grass')])).toEqual({
      polygonId: 'p',
      slope: { meanDeg: 15, maxDeg: 20 },
      landCover: 'tree',
    });
    expect(summarizeTerrain('p', [at(null, null)])).toEqual({ polygonId: 'p', slope: null, landCover: null });
  });
});
