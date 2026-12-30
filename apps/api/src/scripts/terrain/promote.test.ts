import { Mission } from '@trace/schemas';
import { eq, sql } from 'drizzle-orm';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDb } from '../../db';
import { terrainLeases, terrainOsmChunks } from '../../db/schema';
import { ASHKELON_DUNES, clearTerrain, insertTerrainFixture } from '../../modules/terrain/fixtures';
import { findLease, pruneTerrain } from '../../modules/terrain/terrain.lease';
import { OSM_TABLES } from '../../modules/terrain/terrain.tables';
import { TEST_DATABASE_URL } from '../../testing/testing.config';
import { createTestApp, injectAs, resetDb, signInCommander } from '../../testing';
import { lkp, rallyPoint } from '../../modules/missions/fixtures';
import { promoteTerrain } from './promote';

const { db, close } = createDb(TEST_DATABASE_URL);
const STAGING = 'terrain_promote_test';
/** Two blocks of the OpenStreetMap grid. */
const BOX = { west: 34.51, south: 31.61, east: 34.69, north: 31.69 };

const BOX_INSIDE = { west: 34.52, south: 31.62, east: 34.68, north: 31.68 };

const clear = async () => {
  await clearTerrain(db);
  await db.execute(sql`truncate terrain_osm_chunks`);
  await db.execute(sql.raw(`drop schema if exists ${STAGING} cascade`));
};

async function stage() {
  await db.execute(sql.raw(`create schema ${STAGING}`));
  for (const name of Object.values(OSM_TABLES)) {
    await db.execute(sql.raw(`create table ${STAGING}.${name} (like terrain.${name} including defaults)`));
  }
  await insertTerrainFixture(db, ASHKELON_DUNES, STAGING);
  await stageCoverage(BOX);
}

async function stageCoverage(box: typeof BOX) {
  await db.execute(sql.raw(`drop table if exists ${STAGING}.coverage`));
  await db.execute(
    sql.raw(`create table ${STAGING}.coverage as
    select ST_MakeEnvelope(${box.west}, ${box.south}, ${box.east}, ${box.north}, 4326) as geom`),
  );
}

const chunks = () =>
  db.select({ key: terrainOsmChunks.key, preloaded: terrainOsmChunks.preloaded }).from(terrainOsmChunks);
afterAll(() => close());
const roads = async () => {
  const [row] = await db.execute<{ count: number }>(sql`select count(*)::int as count from terrain.roads`);
  return row?.count;
};

describe('promoteTerrain', () => {
  beforeEach(clear);
  afterEach(clear);

  it('marks every block of the box as loaded, and ending a mission deletes none of it', async () => {
    await db.insert(terrainOsmChunks).values({ key: '345_316' });
    await stage();
    expect(await promoteTerrain(db, STAGING, BOX)).toMatchObject({ roads: 1 });
    await pruneTerrain(db);
    expect(await chunks()).toEqual([
      { key: '345_316', preloaded: true },
      { key: '346_316', preloaded: true },
    ]);
    expect(await roads()).toBe(1);
  });

  it('takes the tiles of a full build and keeps them when a mission ends', async () => {
    await stage();
    await db.execute(sql.raw(`create table ${STAGING}.terrain_tiles (layer text, tile_key text, rast raster)`));
    await db.execute(
      sql.raw(
        `insert into ${STAGING}.terrain_tiles
       values ('elevation', '1_1', ST_AddBand(ST_MakeEmptyRaster(2, 2, 34.5, 31.6, 0.01, -0.01, 0, 0, 4326), '16BSI'))`,
      ),
    );
    await promoteTerrain(db, STAGING, BOX);
    await pruneTerrain(db);
    const [tile] = await db.execute<{ on_demand: boolean }>(sql`select on_demand from terrain_tiles`);
    expect(tile?.on_demand).toBe(false);
  });

  it('leaves the blocks the extract does not cover to the public servers', async () => {
    await stage();
    await stageCoverage({ ...BOX, east: 34.59 });
    await promoteTerrain(db, STAGING, BOX);
    expect(await chunks()).toEqual([{ key: '345_316', preloaded: true }]);
  });

  it('can run again, for a refresh', async () => {
    await stage();
    await promoteTerrain(db, STAGING, BOX);
    await promoteTerrain(db, STAGING, BOX);
    expect(await chunks()).toHaveLength(2);
    expect(await roads()).toBe(1);
  });
});

describe('promoteTerrain and the missions', () => {
  afterEach(clear);

  it('leaves ready terrain ready and asks for the rest again at once', async () => {
    const ctx = await createTestApp();
    await resetDb(ctx.db);
    const inject = injectAs(ctx, await signInCommander(ctx));
    const open = async () =>
      Mission.parse(
        (await inject({ method: 'POST', url: '/api/missions', payload: { name: 'מסע', rallyPoint, lkp } })).json(),
      ).id;
    const [ready, waiting] = [await open(), await open()];
    await ctx.db.update(terrainLeases).set({ status: 'ready' }).where(eq(terrainLeases.missionId, ready));
    // Inside the loaded blocks; the other lease keeps the box of its mission, which reaches far beyond them.
    await ctx.db.update(terrainLeases).set(BOX_INSIDE).where(eq(terrainLeases.missionId, ready));
    await clear();
    await stage();
    await promoteTerrain(db, STAGING, BOX);
    expect((await findLease(ctx.db, ready))?.status).toBe('ready');
    expect(await findLease(ctx.db, waiting)).toMatchObject({ status: 'failed', updatedAt: new Date(0) });

    await ctx.db.update(terrainLeases).set({ status: 'ready' }).where(eq(terrainLeases.missionId, waiting));
    await db.execute(sql.raw(`drop schema ${STAGING} cascade`));
    await stage();
    await promoteTerrain(db, STAGING, BOX);
    expect((await findLease(ctx.db, waiting))?.status).toBe('failed');
    await ctx.close();
  });
});
