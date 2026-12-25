import { sql } from 'drizzle-orm';
import type { Db } from '../../db';
import { TERRAIN_TABLES, type TerrainFeature } from './terrain.tables';

/** One feature of the small test area (the Ashkelon dunes), in WGS84 WKT, as the OSM import would produce it. */
interface FixtureFeature {
  feature: TerrainFeature;
  osmId: number;
  kind: string | null;
  name: string | null;
  wkt: string;
}

/** The same features as `scripts/terrain/fixtures/ashkelon-dunes.osm`, which the import script test loads. */
export const ASHKELON_DUNES: FixtureFeature[] = [
  {
    feature: 'road',
    osmId: 101,
    kind: 'secondary',
    name: 'כביש 4',
    wkt: 'LINESTRING(34.55 31.64, 34.554 31.64, 34.558 31.64)',
  },
  {
    feature: 'trail',
    osmId: 102,
    kind: 'track',
    name: null,
    wkt: 'LINESTRING(34.55 31.644, 34.554 31.644, 34.558 31.644)',
  },
  {
    feature: 'trail',
    osmId: 103,
    kind: 'footway',
    name: 'שביל החולות',
    wkt: 'LINESTRING(34.552 31.648, 34.554 31.648)',
  },
  {
    feature: 'waterway',
    osmId: 104,
    kind: 'stream',
    name: 'נחל חולות',
    wkt: 'LINESTRING(34.556 31.636, 34.557 31.634, 34.558 31.632)',
  },
  // Drawn the way OSM draws a coast: land on the left of the direction, so heading south the sea is to the west.
  { feature: 'coastline', osmId: 105, kind: null, name: null, wkt: 'LINESTRING(34.54 31.66, 34.54 31.63)' },
  {
    feature: 'water',
    osmId: 106,
    kind: 'water',
    name: 'בריכה',
    wkt: 'POLYGON((34.556 31.642, 34.5575 31.642, 34.5575 31.643, 34.556 31.643, 34.556 31.642))',
  },
  {
    feature: 'building',
    osmId: 107,
    kind: 'yes',
    name: null,
    wkt: 'POLYGON((34.553 31.645, 34.5535 31.645, 34.5535 31.6455, 34.553 31.6455, 34.553 31.645))',
  },
];

/** Loads features into `schema`'s terrain tables, moving them from WGS84 to ITM the way the import does. */
export async function insertTerrainFixture(db: Db, features: FixtureFeature[], schema = 'terrain') {
  for (const item of features) {
    const table = sql.raw(`${schema}.${TERRAIN_TABLES[item.feature]}`);
    const geom = sql`ST_Multi(ST_Transform(ST_GeomFromText(${item.wkt}, 4326), 2039))`;
    const shape =
      item.feature === 'water' || item.feature === 'building'
        ? geom
        : sql`ST_Transform(ST_GeomFromText(${item.wkt}, 4326), 2039)`;
    if (item.feature === 'coastline') {
      await db.execute(sql`insert into ${table} (osm_id, name, geom) values (${item.osmId}, ${item.name}, ${shape})`);
    } else {
      await db.execute(
        sql`insert into ${table} (osm_id, kind, name, geom) values (${item.osmId}, ${item.kind}, ${item.name}, ${shape})`,
      );
    }
  }
}

/** Empties the terrain tables. */
export async function clearTerrain(db: Db) {
  const tables = Object.values(TERRAIN_TABLES).map((name) => `terrain.${name}`);
  await db.execute(sql.raw(`truncate ${tables.join(', ')}`));
}
