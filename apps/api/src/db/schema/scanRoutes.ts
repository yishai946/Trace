import type { LngLat } from '@trace/geo';
import { boolean, index, integer, jsonb, pgTable, real, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { users } from './auth';
import { polygons } from './missions';
import { participations } from './participants';

/**
 * The scan routes the commander approved for a polygon (UC-C27): one row per searcher. A new approval replaces the
 * polygon's rows. The route is kept as GeoJSON coordinates: nothing queries it spatially, and the coverage is still
 * counted from the cells actually walked (decision 103). `stale` once the polygon's boundary changed after approval.
 */
export const scanRoutes = pgTable(
  'scan_routes',
  {
    id: uuid().primaryKey().defaultRandom(),
    polygonId: uuid('polygon_id')
      .notNull()
      .references(() => polygons.id, { onDelete: 'cascade' }),
    participationId: uuid('participation_id')
      .notNull()
      .references(() => participations.id, { onDelete: 'cascade' }),
    route: jsonb().$type<LngLat[][]>().notNull(),
    walkSeconds: integer('walk_seconds').notNull(),
    lengthMeters: integer('length_meters').notNull(),
    meanGradePercent: real('mean_grade_percent').notNull(),
    spacingMeters: real('spacing_meters').notNull(),
    approvedBy: uuid('approved_by')
      .notNull()
      .references(() => users.id),
    approvedAt: timestamp('approved_at', { withTimezone: true }).notNull().defaultNow(),
    stale: boolean().notNull().default(false),
  },
  (t) => [
    uniqueIndex('scan_routes_polygon_participation_idx').on(t.polygonId, t.participationId),
    index('scan_routes_participation_idx').on(t.participationId),
  ],
);
