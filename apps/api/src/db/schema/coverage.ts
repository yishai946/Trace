import { boolean, integer, jsonb, pgTable, primaryKey, timestamp, uuid } from 'drizzle-orm/pg-core';
import { participations } from './participants';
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
  /** Whether the polygon's hex cells were counted along with the ground; false on rows from before them: counted again. */
  cellsCounted: boolean('cells_counted').notNull().default(false),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/**
 * The cells of a polygon's hex grid a searcher has covered (UC-S02): one row per cell and searcher, only for cells
 * somebody covered; the rest of the grid is computed from the polygon when it is shown. The Coverage of a polygon counts
 * the distinct cells; the number of searchers in a cell is how busy it was. A searcher passing again only moves
 * `last_at`. No exact route is kept here: a cell is about 4 m wide.
 */
export const polygonCells = pgTable(
  'polygon_cells',
  {
    polygonId: uuid('polygon_id')
      .notNull()
      .references(() => polygons.id, { onDelete: 'cascade' }),
    q: integer().notNull(),
    r: integer().notNull(),
    participationId: uuid('participation_id')
      .notNull()
      .references(() => participations.id, { onDelete: 'cascade' }),
    firstAt: timestamp('first_at', { withTimezone: true }).notNull(),
    lastAt: timestamp('last_at', { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.polygonId, t.q, t.r, t.participationId] })],
);
