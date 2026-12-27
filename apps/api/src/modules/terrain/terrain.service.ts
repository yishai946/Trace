import { hexCenter, landCoverOfCode, type HexCell, type LandCover, type LngLat } from '@trace/geo';
import { sql } from 'drizzle-orm';
import type { Db, Tx } from '../../db';
import { SRID } from '../../db/geometry';
import type { TERRAIN_LAYERS } from '../../db/schema';
import { rasterFromWkb, sampleRaster, type RasterTile } from './terrain.raster';

/** What the ground is at one place. A field is `null` where the layer has no data there (open sea, outside the country). */
export interface Terrain {
  /** Meters above sea level (Copernicus GLO-30, rounded to a meter). */
  elevationM: number | null;
  /** Steepness in whole degrees, 0 flat to 90 vertical. */
  slopeDeg: number | null;
  landCover: LandCover | null;
}

interface TileRow extends Record<string, unknown> {
  layer: (typeof TERRAIN_LAYERS)[number];
  wkb: Buffer;
}

const NO_TERRAIN: Terrain = { elevationM: null, slopeDeg: null, landCover: null };

/**
 * The terrain at each point, in the order given. The tiles that hold the points are read once, in one query, and the
 * pixels are looked up here: asking PostGIS for each point costs about 100 µs a point and layer (it unpacks the tile
 * every time), which is 3 s for 10,000 cells, while this costs one read per tile however many points fall in it.
 */
export async function terrainAtPoints(db: Db | Tx, points: readonly LngLat[]): Promise<Terrain[]> {
  if (points.length === 0) return [];
  const input = JSON.stringify(points.map(([lng, lat]) => ({ lng, lat })));
  const rows = await db.execute<TileRow>(sql`
    SELECT t.layer, ST_AsBinary(t.rast) AS wkb
    FROM terrain_tiles t
    WHERE t.id IN (
      SELECT hit.id
      FROM (
        SELECT ST_SetSRID(ST_MakePoint(lng, lat), ${SRID}) AS geom
        FROM jsonb_to_recordset(${input}::jsonb) AS x(lng float8, lat float8)
      ) p
      JOIN terrain_tiles hit ON ST_ConvexHull(hit.rast) && p.geom)
    ORDER BY t.id`);
  const layers: Record<(typeof TERRAIN_LAYERS)[number], RasterTile[]> = { elevation: [], slope: [], land_cover: [] };
  for (const row of rows) layers[row.layer].push(rasterFromWkb(row.wkb));
  // A point on the border of two tiles takes the first tile that has data for it.
  const valueAt = (layer: RasterTile[], [lng, lat]: LngLat) => {
    for (const tile of layer) {
      const value = sampleRaster(tile, lng, lat);
      if (value !== null) return value;
    }
    return null;
  };
  return points.map((point) => {
    const code = valueAt(layers.land_cover, point);
    return {
      elevationM: valueAt(layers.elevation, point),
      slopeDeg: valueAt(layers.slope, point),
      landCover: code === null ? null : landCoverOfCode(code),
    };
  });
}

export async function terrainAtPoint(db: Db, point: LngLat): Promise<Terrain> {
  return (await terrainAtPoints(db, [point]))[0] ?? NO_TERRAIN;
}

/** The terrain at the center of each hex cell of a polygon's grid (`origin` is the grid's origin, as in `@trace/geo`). */
export function terrainAtCells(db: Db, origin: LngLat, cells: readonly HexCell[]): Promise<Terrain[]> {
  return terrainAtPoints(
    db,
    cells.map((cell) => hexCenter(origin, cell)),
  );
}
