import { integer, pgTable, primaryKey, timestamp, uuid } from 'drizzle-orm/pg-core';
import { participations } from './participants';
import { polygons } from './missions';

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
