import { boolean, jsonb, pgTable, timestamp, uuid } from 'drizzle-orm/pg-core';
import { polygons } from './missions';

/**
 * What the Coverage Estimate of a polygon has counted so far, so a batch of GPS points adds its own segments instead of
 * counting every point again. A cache: it can be deleted and is rebuilt from `track_points`. `area` is the searched
 * ground as GeoJSON before it is cut to the polygon, so editing the polygon needs no recount; `cursors` holds, per
 * assignment, the last point counted and the highest point id seen.
 */
export const polygonCoverage = pgTable('polygon_coverage', {
  polygonId: uuid('polygon_id')
    .primaryKey()
    .references(() => polygons.id, { onDelete: 'cascade' }),
  area: jsonb(),
  cursors: jsonb().notNull().default({}),
  searched: boolean().notNull().default(false),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
