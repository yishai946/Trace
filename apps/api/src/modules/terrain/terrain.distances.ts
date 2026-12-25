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

const NOTHING_IMPORTED: TerrainDistances = {
  road: null,
  trail: null,
  waterway: null,
  water: null,
  coastline: null,
  building: null,
};

/**
 * How far each WGS84 point is from the nearest road, trail, waterway, water body, coastline and building, in the order
 * given. One query for all of them: each point is moved to ITM, so the distances are in metres, and the index finds the
 * nearest feature of each layer.
 */
export async function distancesToTerrainAtPoints(db: Db, points: readonly TerrainPoint[]): Promise<TerrainDistances[]> {
  if (points.length === 0) return [];
  const nearest = TERRAIN_FEATURES.map(
    (feature) => sql`(
      select ST_Distance(t.geom, p.geom) from ${sql.raw(`terrain.${TERRAIN_TABLES[feature]}`)} t
      order by t.geom <-> p.geom limit 1
    ) as ${sql.identifier(feature)}`,
  );
  const input = JSON.stringify(points.map(({ lon, lat }) => ({ lon, lat })));
  const rows = await db.execute<TerrainDistances>(sql`
    select ${sql.join(nearest, sql`, `)}
    from (
      select i, ST_Transform(ST_SetSRID(ST_MakePoint((e->>'lon')::float8, (e->>'lat')::float8), 4326), 2039) as geom
      from jsonb_array_elements(${input}::jsonb) with ordinality as x(e, i)
    ) p
    order by p.i
  `);
  return [...rows];
}

/** `distancesToTerrainAtPoints` for one point. */
export async function distancesToTerrain(db: Db, point: TerrainPoint): Promise<TerrainDistances> {
  return (await distancesToTerrainAtPoints(db, [point]))[0] ?? NOTHING_IMPORTED;
}
