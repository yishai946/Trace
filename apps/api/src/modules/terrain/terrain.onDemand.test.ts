import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDb } from '../../db';
import { missions, terrainLeases, terrainOsmChunks, terrainTiles, users } from '../../db/schema';
import { TEST_DATABASE_URL } from '../../testing/testing.config';
import type { GridSource } from './terrain.grid';
import { boxOf, findLease, releaseMissionTerrain } from './terrain.lease';
import { loadMissionTerrain, requestMissionTerrain, type TerrainSources } from './terrain.onDemand';
import type { OsmFeature } from './terrain.osm';

const { db, close } = createDb(TEST_DATABASE_URL);
afterAll(() => close());

const DEM_PIXEL = 1 / 3600;
const COVER_PIXEL = 1 / 12000;
const grid = (pixel: number, value: number): GridSource => ({
  pixel,
  readWindow: async (_x, _y, width, height) => new Float32Array(width * height).fill(value),
});

const road = (osmId: number): OsmFeature => ({
  feature: 'road',
  osmId,
  kind: 'secondary',
  name: null,
  wkt: 'LINESTRING(35.01 31.51, 35.02 31.52)',
  area: false,
});
const lake = (osmId: number): OsmFeature => ({
  feature: 'water',
  osmId,
  kind: 'water',
  name: null,
  wkt: 'MULTILINESTRING((35.01 31.51, 35.02 31.51, 35.02 31.52, 35.01 31.52, 35.01 31.51))',
  area: true,
});

function sources(osm: TerrainSources['osm']): TerrainSources {
  return { raster: { dem: grid(DEM_PIXEL, 100), landCover: grid(COVER_PIXEL, 10) }, osm };
}

const count = async (table: string) =>
  Number((await db.execute<{ n: string }>(sql`select count(*) as n from ${sql.raw(table)}`))[0]?.n);

async function newMission(): Promise<string> {
  const n = Math.random().toString(36).slice(2, 10);
  const [user] = await db
    .insert(users)
    .values({ name: 'מפקד', email: `${n}@trace.test`, phoneNumber: `+9725${Math.floor(Math.random() * 1e8)}` })
    .returning({ id: users.id });
  const [mission] = await db
    .insert(missions)
    .values({
      commanderId: user?.id ?? '',
      name: 'חיפוש',
      joinCode: n,
      rallyPoint: { type: 'Point', coordinates: [35.0, 31.5] },
    })
    .returning({ id: missions.id });
  return mission?.id ?? '';
}

const NEED = { center: [35.0, 31.5] as [number, number], radius95Meters: 1500 };
const FAR = { center: [35.4, 31.9] as [number, number], radius95Meters: 1500 };

beforeEach(async () => {
  await db.execute(sql`truncate terrain_tiles, terrain_osm_chunks, terrain.roads, terrain.water restart identity`);
  await db.delete(terrainLeases);
});

describe('loading the terrain of a mission', () => {
  it('loads tiles and OpenStreetMap blocks of the area, and marks the lease ready', async () => {
    const missionId = await newMission();
    const osm = vi.fn(async () => [road(1)]);
    await requestMissionTerrain(db, missionId, NEED);
    await loadMissionTerrain(db, sources(osm), missionId, { pauseMs: 0 });
    expect((await findLease(db, missionId))?.status).toBe('ready');
    expect(await count('terrain_tiles')).toBeGreaterThan(0);
    expect(await count('terrain_osm_chunks')).toBeGreaterThan(0);
    expect(osm.mock.calls.length).toBe(await count('terrain_osm_chunks'));
    const [row] = await db.execute<{ on_demand: boolean }>(sql`select on_demand from terrain.roads limit 1`);
    expect(row?.on_demand).toBe(true);
  });

  it('does not read again what is already stored, and a larger need loads only the new part', async () => {
    const missionId = await newMission();
    const osm = vi.fn(async () => [road(1)]);
    await requestMissionTerrain(db, missionId, NEED);
    await loadMissionTerrain(db, sources(osm), missionId, { pauseMs: 0 });
    const tiles = await count('terrain_tiles');
    const calls = osm.mock.calls.length;
    const readWindow = vi.fn(async (_x: number, _y: number, w: number, h: number) => new Float32Array(w * h).fill(1));
    const again = { raster: { dem: { pixel: DEM_PIXEL, readWindow }, landCover: grid(COVER_PIXEL, 10) }, osm };
    await loadMissionTerrain(db, again, missionId, { pauseMs: 0 });
    expect(readWindow).not.toHaveBeenCalled();
    expect(osm.mock.calls.length).toBe(calls);
    expect(await count('terrain_tiles')).toBe(tiles);

    const { loadNeeded } = await requestMissionTerrain(db, missionId, { ...NEED, radius95Meters: 8000 });
    expect(loadNeeded).toBe(true);
    await loadMissionTerrain(db, sources(osm), missionId, { pauseMs: 0 });
    expect(await count('terrain_tiles')).toBeGreaterThan(tiles);
    expect(osm.mock.calls.length).toBeGreaterThan(calls);
  });

  it('says nothing needs loading when the lease already covers the need and is ready', async () => {
    const missionId = await newMission();
    await requestMissionTerrain(db, missionId, NEED);
    await loadMissionTerrain(
      db,
      sources(async () => []),
      missionId,
      { pauseMs: 0 },
    );
    expect((await requestMissionTerrain(db, missionId, NEED)).loadNeeded).toBe(false);
  });

  it('replaces a feature that two blocks both returned instead of repeating it', async () => {
    const missionId = await newMission();
    await requestMissionTerrain(db, missionId, { ...NEED, radius95Meters: 12_000 });
    await loadMissionTerrain(
      db,
      sources(async () => [road(7), lake(8)]),
      missionId,
      { pauseMs: 0 },
    );
    expect(await count('terrain.roads')).toBe(1);
    expect(await count('terrain.water')).toBe(1);
  });

  it('marks the lease failed with the reason when a service is down, and finishes when it is tried again', async () => {
    const missionId = await newMission();
    await requestMissionTerrain(db, missionId, NEED);
    const down = sources(async () => {
      throw new Error('Overpass failed (overpass-api.de: HTTP 504)');
    });
    await expect(loadMissionTerrain(db, down, missionId, { pauseMs: 0 })).rejects.toThrow('Overpass failed');
    expect(await findLease(db, missionId)).toMatchObject({ status: 'failed', error: expect.stringContaining('504') });
    await loadMissionTerrain(
      db,
      sources(async () => [road(1)]),
      missionId,
      { pauseMs: 0 },
    );
    expect(await findLease(db, missionId)).toMatchObject({ status: 'ready', error: null });
  });

  it('loads OpenStreetMap while the rasters load, and a failure waits for them to finish', async () => {
    const missionId = await newMission();
    await requestMissionTerrain(db, missionId, NEED);
    const readWindow = vi.fn(async (_x: number, _y: number, w: number, h: number) => new Float32Array(w * h).fill(1));
    let readsWhenAsked = -1;
    const down: TerrainSources = {
      raster: { dem: { pixel: DEM_PIXEL, readWindow }, landCover: grid(COVER_PIXEL, 10) },
      osm: async () => {
        readsWhenAsked = readWindow.mock.calls.length;
        throw new Error('Overpass failed');
      },
    };
    await expect(loadMissionTerrain(db, down, missionId, { pauseMs: 0 })).rejects.toThrow('Overpass failed');
    const reads = readWindow.mock.calls.length;
    expect(readsWhenAsked).toBeLessThan(reads);
    const layers = await db.select({ layer: terrainTiles.layer }).from(terrainTiles);
    expect(new Set(layers.map((row) => row.layer))).toEqual(new Set(['elevation', 'slope', 'land_cover']));
  });
});

describe('releasing the terrain of a mission', () => {
  it('deletes what only this mission needed and keeps what another active mission needs', async () => {
    const first = await newMission();
    const second = await newMission();
    const osm = async () => [road(1)];
    await requestMissionTerrain(db, first, NEED);
    await loadMissionTerrain(db, sources(osm), first, { pauseMs: 0 });
    const afterFirst = await count('terrain_tiles');
    await requestMissionTerrain(db, second, FAR);
    await loadMissionTerrain(db, sources(osm), second, { pauseMs: 0 });
    expect(await count('terrain_tiles')).toBeGreaterThan(afterFirst);

    await releaseMissionTerrain(db, first);
    expect(await count('terrain_tiles')).toBeGreaterThan(0);
    expect(await findLease(db, first)).toBeNull();
    const [near] = await db.execute<{ n: string }>(
      sql`select count(*) as n from terrain_tiles where ST_Intersects(ST_Envelope(rast::geometry), ST_SetSRID(ST_MakePoint(35.0, 31.5), 4326))`,
    );
    expect(Number(near?.n)).toBe(0);

    await releaseMissionTerrain(db, second);
    expect(await count('terrain_tiles')).toBe(0);
    expect(await count('terrain.roads')).toBe(0);
    expect(await count('terrain_osm_chunks')).toBe(0);
  });

  it('keeps ground that is shared by two missions, and terrain that was imported by the commands', async () => {
    const first = await newMission();
    const second = await newMission();
    await db.execute(sql`insert into terrain.roads (osm_id, kind, geom, on_demand)
      values (99, 'service', ST_Transform(ST_GeomFromText('LINESTRING(35.0 31.5, 35.001 31.5)', 4326), 2039), false)`);
    for (const id of [first, second]) {
      await requestMissionTerrain(db, id, NEED);
      await loadMissionTerrain(
        db,
        sources(async () => [road(1)]),
        id,
        { pauseMs: 0 },
      );
    }
    const tiles = await count('terrain_tiles');
    await releaseMissionTerrain(db, first);
    expect(await count('terrain_tiles')).toBe(tiles);
    await releaseMissionTerrain(db, second);
    expect(await count('terrain_tiles')).toBe(0);
    expect(await count('terrain.roads')).toBe(1);
  });

  it('removes the lease with its mission', async () => {
    const missionId = await newMission();
    await requestMissionTerrain(db, missionId, NEED);
    await db.delete(missions).where(eq(missions.id, missionId));
    expect(await count('terrain_leases')).toBe(0);
    expect(await db.select().from(terrainTiles)).toBeDefined();
    expect(await db.select().from(terrainOsmChunks)).toBeDefined();
  });
});

describe('loads that overlap changes', () => {
  it('does not call an older, smaller load ready when the area has grown meanwhile', async () => {
    const missionId = await newMission();
    await requestMissionTerrain(db, missionId, NEED);
    const osm = async () => {
      // While the first load runs, a polygon far away makes the area grow.
      await requestMissionTerrain(db, missionId, { ...NEED, radius95Meters: 9000 });
      return [];
    };
    await loadMissionTerrain(db, sources(osm), missionId, { pauseMs: 0 });
    expect((await findLease(db, missionId))?.status).toBe('pending');
    await loadMissionTerrain(
      db,
      sources(async () => []),
      missionId,
      { pauseMs: 0 },
    );
    expect((await findLease(db, missionId))?.status).toBe('ready');
  });

  it('deletes what a load wrote for a mission that ended while it ran', async () => {
    const missionId = await newMission();
    await requestMissionTerrain(db, missionId, NEED);
    const osm = async () => {
      await releaseMissionTerrain(db, missionId);
      return [road(1)];
    };
    await loadMissionTerrain(db, sources(osm), missionId, { pauseMs: 0 });
    expect(await count('terrain_tiles')).toBe(0);
    expect(await count('terrain.roads')).toBe(0);
    expect(await count('terrain_osm_chunks')).toBe(0);
  });

  it('finishes a block whose slope tile is missing, and shows pending again while retrying', async () => {
    const missionId = await newMission();
    await requestMissionTerrain(db, missionId, NEED);
    await loadMissionTerrain(
      db,
      sources(async () => []),
      missionId,
      { pauseMs: 0 },
    );
    const tiles = await count('terrain_tiles');
    await db.execute(
      sql`delete from terrain_tiles where layer = 'slope' and id = (select min(id) from terrain_tiles where layer = 'slope')`,
    );
    await loadMissionTerrain(
      db,
      sources(async () => []),
      missionId,
      { pauseMs: 0 },
    );
    expect(await count('terrain_tiles')).toBe(tiles);
    expect(boxOf((await findLease(db, missionId)) ?? { west: 0, south: 0, east: 0, north: 0 }).west).toBeLessThan(35);
  });
});

describe('overlapping jobs and ended missions', () => {
  it('leaves one copy of a feature when two missions load the same blocks at once', async () => {
    const first = await newMission();
    const second = await newMission();
    for (const id of [first, second]) await requestMissionTerrain(db, id, NEED);
    const osm = async () => [road(1), lake(2)];
    await Promise.all([first, second].map((id) => loadMissionTerrain(db, sources(osm), id, { pauseMs: 0 })));
    expect(await count('terrain.roads')).toBe(1);
    expect(await count('terrain.water')).toBe(1);
  });

  it('does not bring the lease back for a mission that already ended', async () => {
    const missionId = await newMission();
    await requestMissionTerrain(db, missionId, NEED);
    await db.update(missions).set({ status: 'ended_stopped' }).where(eq(missions.id, missionId));
    await releaseMissionTerrain(db, missionId);
    expect(await requestMissionTerrain(db, missionId, NEED)).toEqual({ loadNeeded: false });
    expect(await findLease(db, missionId)).toBeNull();
  });
});
