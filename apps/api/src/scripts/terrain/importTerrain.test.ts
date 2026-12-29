import { fileURLToPath } from 'node:url';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '../../db';
import { distancesToTerrain } from '../../modules/terrain/terrain.distances';
import { clearTerrain } from '../../modules/terrain/fixtures';
import { TEST_DATABASE_URL } from '../../testing/testing.config';
import { importTerrain } from './importTerrain';
import { hasOsm2pgsql } from './osm2pgsql';

const FIXTURE = fileURLToPath(new URL('fixtures/ashkelon-dunes.osm', import.meta.url));
const { db, close } = createDb(TEST_DATABASE_URL);
const installed = await hasOsm2pgsql();

// The real osm2pgsql run on a small hand-made OpenStreetMap file. It is skipped where osm2pgsql is not installed;
// replace.test.ts and terrain.test.ts cover the copy and the distances without it.
describe.skipIf(!installed)('importTerrain with osm2pgsql', () => {
  beforeAll(() => clearTerrain(db));
  afterAll(async () => {
    await clearTerrain(db);
    await close();
  });

  it('sorts the file into the terrain tables, in ITM, and measures distances on them', async () => {
    const counts = await importTerrain(TEST_DATABASE_URL, FIXTURE);
    // The wall and the unnamed lake's outer way are ignored; the lake relation and the pond are two water bodies.
    expect(counts).toEqual({ roads: 1, trails: 2, waterways: 1, water: 2, coastline: 1, buildings: 1, places: 1 });
    const [srid] = await db.execute<{ srid: number }>(sql`select distinct ST_SRID(geom) as srid from terrain.roads`);
    expect(srid?.srid).toBe(2039);
    const result = await distancesToTerrain(db, { lon: 34.5552, lat: 31.641 });
    expect(result.road).toBeCloseTo(111, -1);
    expect(result.trail).toBeCloseTo(333.6, -1);
  });

  it('runs again without duplicates and leaves no staging schema', async () => {
    await importTerrain(TEST_DATABASE_URL, FIXTURE);
    const counts = await importTerrain(TEST_DATABASE_URL, FIXTURE);
    expect(counts.roads).toBe(1);
    expect(counts.trails).toBe(2);
    const schemas = await db.execute<{ schema_name: string }>(
      sql`select schema_name from information_schema.schemata where schema_name = 'terrain_import'`,
    );
    expect(schemas).toHaveLength(0);
  });
});
