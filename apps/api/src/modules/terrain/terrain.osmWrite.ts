import { sql } from 'drizzle-orm';
import type { Db, Tx } from '../../db';
import type { OsmFeature } from './terrain.osm';
import { OSM_LAYERS, OSM_TABLES, type OsmLayer } from './terrain.tables';

const BATCH_SIZE = 2000;
const OSM_WRITE_LOCK = 855_002;

/**
 * Stores features loaded for a mission, marked `on_demand`. A feature that is already there (a long road crosses
 * several blocks) is replaced, not repeated. Areas are built from their outline in PostGIS; an outline that does not
 * close gives no area and is left out.
 */
export async function writeOsmFeatures(database: Db, features: readonly OsmFeature[]): Promise<number> {
  return database.transaction(async (db) => {
    // Two missions loading overlapping blocks write one after the other: the second replaces the first's rows.
    await db.execute(sql`select pg_advisory_xact_lock(${OSM_WRITE_LOCK})`);
    let written = 0;
    for (const feature of OSM_LAYERS) {
      const mine = features.filter((f) => f.feature === feature);
      for (let from = 0; from < mine.length; from += BATCH_SIZE) {
        written += await writeBatch(db, feature, mine.slice(from, from + BATCH_SIZE));
      }
    }
    return written;
  });
}

async function writeBatch(db: Tx, feature: OsmLayer, batch: readonly OsmFeature[]): Promise<number> {
  const table = sql.raw(`terrain.${OSM_TABLES[feature]}`);
  const rows = JSON.stringify(
    batch.map((f) => ({ osm_id: f.osmId, kind: f.kind ?? '', name: f.name, wkt: f.wkt, area: f.area })),
  );
  const isArea = feature === 'water' || feature === 'building';
  const geometry = isArea
    ? sql`ST_Multi(ST_BuildArea(ST_LineMerge(ST_GeomFromText(x.wkt, 4326))))`
    : sql`ST_GeomFromText(x.wkt, 4326)`;
  const columns = feature === 'coastline' ? sql`osm_id, name` : sql`osm_id, kind, name`;
  const values = feature === 'coastline' ? sql`x.osm_id, x.name` : sql`x.osm_id, x.kind, x.name`;
  await db.execute(sql`
      delete from ${table} where on_demand and osm_id in (
        select osm_id from jsonb_to_recordset(${rows}::jsonb) as x(osm_id bigint))`);
  const inserted = await db.execute(sql`
      insert into ${table} (${columns}, geom, on_demand)
      select ${values}, ST_Transform(g.geom, 2039), true
      from jsonb_to_recordset(${rows}::jsonb) as x(osm_id bigint, kind text, name text, wkt text, area boolean)
      cross join lateral (select ${geometry} as geom) g
      where g.geom is not null and not ST_IsEmpty(g.geom)
        -- Already there with the load of the whole country.
        and not exists (select 1 from ${table} t where t.osm_id = x.osm_id and not t.on_demand)
      returning osm_id`);
  return inserted.length;
}
