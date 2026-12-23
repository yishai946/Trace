import { sql } from 'drizzle-orm';
import type { Db } from '../../db';
import { TERRAIN_FEATURES, TERRAIN_TABLES, type TerrainFeature } from './terrain.tables';

export { OSM_ATTRIBUTION, TERRAIN_FEATURES, TERRAIN_TABLES, type TerrainFeature } from './terrain.tables';

/** Metres from a point to the nearest feature of each layer; `null` for a layer with no rows (not imported yet). */
export type TerrainDistances = Record<TerrainFeature, number | null>;

export interface TerrainPoint {
  lon: number;
  lat: number;
}

/**
 * How far a WGS84 point is from the nearest road, trail, waterway, water body, coastline and building. The point is
 * moved to ITM first, so the distances are in metres; the index finds the nearest feature of each layer.
 */
export async function distancesToTerrain(db: Db, point: TerrainPoint): Promise<TerrainDistances> {
  const nearest = TERRAIN_FEATURES.map(
    (feature) => sql`(
      select ST_Distance(t.geom, p.geom) from ${sql.raw(`terrain.${TERRAIN_TABLES[feature]}`)} t
      order by t.geom <-> p.geom limit 1
    ) as ${sql.identifier(feature)}`,
  );
  const rows = await db.execute<TerrainDistances>(sql`
    select ${sql.join(nearest, sql`, `)}
    from (select ST_Transform(ST_SetSRID(ST_MakePoint(${point.lon}, ${point.lat}), 4326), 2039) as geom) p
  `);
  const row = rows[0];
  return {
    road: row?.road ?? null,
    trail: row?.trail ?? null,
    waterway: row?.waterway ?? null,
    water: row?.water ?? null,
    coastline: row?.coastline ?? null,
    building: row?.building ?? null,
  };
}
