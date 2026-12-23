import { customType, index, integer, pgTable, text, uniqueIndex } from 'drizzle-orm/pg-core';
import { sql, type SQL } from 'drizzle-orm';

/** A PostGIS raster. Only the import writes it (as hex WKB) and only SQL reads it, so the TS type is opaque. */
const raster = customType<{ data: string; driverData: string }>({
  dataType: () => 'raster',
  toDriver: (hexWkb): SQL => sql`${hexWkb}::raster`,
});

/** The three layers the server keeps: `elevation` (m), `slope` (degrees) and `land_cover` (ESA WorldCover codes). */
export const TERRAIN_LAYERS = ['elevation', 'slope', 'land_cover'] as const;

/**
 * Terrain of the country as raster tiles, one band each, loaded by `pnpm --filter @trace/api terrain:import` and read by
 * `modules/terrain` (#585). Not part of any mission, so no foreign keys. `tile_key` names the block of the source grid a
 * tile came from, which makes the import safe to run again.
 */
export const terrainTiles = pgTable(
  'terrain_tiles',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    layer: text({ enum: TERRAIN_LAYERS }).notNull(),
    tileKey: text('tile_key').notNull(),
    rast: raster().notNull(),
  },
  (t) => [
    uniqueIndex('terrain_tiles_layer_key_idx').on(t.layer, t.tileKey),
    index('terrain_tiles_extent_idx').using('gist', sql`ST_ConvexHull(${t.rast})`),
  ],
);
