import {
  boolean,
  customType,
  doublePrecision,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { sql, type SQL } from 'drizzle-orm';
import { missions } from './missions';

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
    /** Loaded for a mission's area (#855) and removed when no active mission needs it; tiles of `terrain:import-raster` are not. */
    onDemand: boolean('on_demand').notNull().default(false),
  },
  (t) => [
    uniqueIndex('terrain_tiles_layer_key_idx').on(t.layer, t.tileKey),
    index('terrain_tiles_extent_idx').using('gist', sql`ST_ConvexHull(${t.rast})`),
  ],
);

export const TERRAIN_LEASE_STATUSES = ['pending', 'ready', 'failed'] as const;

/**
 * The area of terrain a mission needs (#855), one row per mission: the box grows when the mission needs more ground
 * and the row is removed when the mission ends. `status` says whether the terrain of the box is all there: the heat
 * map is computed from `ready` terrain, and shows that data is missing while it is `pending` or `failed`.
 */
export const terrainLeases = pgTable('terrain_leases', {
  missionId: uuid('mission_id')
    .primaryKey()
    .references(() => missions.id, { onDelete: 'cascade' }),
  west: doublePrecision().notNull(),
  south: doublePrecision().notNull(),
  east: doublePrecision().notNull(),
  north: doublePrecision().notNull(),
  status: text({ enum: TERRAIN_LEASE_STATUSES }).notNull().default('pending'),
  /** Why the last load failed. */
  error: text(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/**
 * The blocks of the OpenStreetMap grid already loaded into `terrain.*`, so they are loaded once. A `preloaded` block came
 * with the load of the whole country and stays when no mission needs it.
 */
export const terrainOsmChunks = pgTable('terrain_osm_chunks', {
  key: text().primaryKey(),
  loadedAt: timestamp('loaded_at', { withTimezone: true }).notNull().defaultNow(),
  preloaded: boolean().notNull().default(false),
});
