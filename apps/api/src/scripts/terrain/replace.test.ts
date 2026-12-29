import { sql } from 'drizzle-orm';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDb } from '../../db';
import { ASHKELON_DUNES, clearTerrain, insertTerrainFixture } from '../../modules/terrain/fixtures';
import { distancesToTerrain } from '../../modules/terrain/terrain.distances';
import { OSM_TABLES } from '../../modules/terrain/terrain.tables';
import { TEST_DATABASE_URL } from '../../testing/testing.config';
import { replaceTerrain } from './replace';

const { db, close } = createDb(TEST_DATABASE_URL);
const STAGING = 'terrain_replace_test';

/** A staging schema shaped like the terrain tables, as osm2pgsql leaves it. */
async function stage(features = ASHKELON_DUNES) {
  await db.execute(sql.raw(`drop schema if exists ${STAGING} cascade`));
  await db.execute(sql.raw(`create schema ${STAGING}`));
  for (const name of Object.values(OSM_TABLES)) {
    await db.execute(sql.raw(`create table ${STAGING}.${name} (like terrain.${name} including defaults)`));
  }
  await insertTerrainFixture(db, features, STAGING);
}

async function count(name: string) {
  const [row] = await db.execute<{ count: number }>(sql.raw(`select count(*)::int as count from terrain.${name}`));
  return row?.count;
}

describe('replaceTerrain', () => {
  beforeEach(() => clearTerrain(db));
  afterEach(() => db.execute(sql.raw(`drop schema if exists ${STAGING} cascade`)));
  afterAll(async () => {
    await clearTerrain(db);
    await close();
  });

  it('copies every table and records the source', async () => {
    await stage();
    const counts = await replaceTerrain(db, STAGING, 'dunes.osm');
    expect(counts).toEqual({ roads: 1, trails: 2, waterways: 1, water: 1, coastline: 1, buildings: 1, places: 0 });
    expect(await count('trails')).toBe(2);
    const [info] = await db.execute<{ source: string }>(sql`select source from terrain.import_info`);
    expect(info?.source).toBe('dunes.osm');
    expect((await distancesToTerrain(db, { lon: 34.5552, lat: 31.641 })).road).toBeGreaterThan(100);
  });

  it('can run twice in a row without duplicates, and replaces what changed', async () => {
    await stage();
    await replaceTerrain(db, STAGING, 'first.osm');
    await replaceTerrain(db, STAGING, 'second.osm');
    expect(await count('roads')).toBe(1);
    expect(await count('trails')).toBe(2);

    await stage(ASHKELON_DUNES.filter((item) => item.feature !== 'building'));
    await replaceTerrain(db, STAGING, 'third.osm');
    expect(await count('buildings')).toBe(0);
    expect(await count('roads')).toBe(1);
    const [info] = await db.execute<{ count: number }>(sql`select count(*)::int as count from terrain.import_info`);
    expect(info?.count).toBe(1);
  });

  it('refuses an import with no rows and keeps the data it had', async () => {
    await stage();
    await replaceTerrain(db, STAGING, 'good.osm');
    await stage([]);
    await expect(replaceTerrain(db, STAGING, 'empty.osm')).rejects.toThrow('no rows');
    expect(await count('roads')).toBe(1);
  });

  it('keeps the old data when the copy fails halfway', async () => {
    await stage();
    await replaceTerrain(db, STAGING, 'good.osm');
    await db.execute(sql.raw(`drop table ${STAGING}.buildings`));
    await expect(replaceTerrain(db, STAGING, 'broken.osm')).rejects.toThrow();
    expect(await count('roads')).toBe(1);
    expect(await count('buildings')).toBe(1);
  });
});
