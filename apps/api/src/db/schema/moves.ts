import { sql } from 'drizzle-orm';
import { index, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { users } from './auth';
import { timestamps } from './columns';
import { moveStatus } from './enums';
import { messages } from './messages';
import { missions, polygons } from './missions';
import { participations } from './participants';

/**
 * The commander's request that an assigned searcher moves (decision 140), carried by a critical message and applied
 * when the searcher confirms it. A searcher has one pending order at most.
 */
export const moveOrders = pgTable(
  'move_orders',
  {
    id: uuid().primaryKey().defaultRandom(),
    missionId: uuid('mission_id')
      .notNull()
      .references(() => missions.id, { onDelete: 'cascade' }),
    participationId: uuid('participation_id')
      .notNull()
      .references(() => participations.id, { onDelete: 'cascade' }),
    fromPolygonId: uuid('from_polygon_id')
      .notNull()
      .references(() => polygons.id, { onDelete: 'cascade' }),
    /** Null: back to the rally point. */
    toPolygonId: uuid('to_polygon_id').references(() => polygons.id, { onDelete: 'cascade' }),
    messageId: uuid('message_id')
      .notNull()
      .references(() => messages.id, { onDelete: 'cascade' }),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id),
    status: moveStatus().notNull().default('pending'),
    /** The error code that stopped a failed move. */
    failure: text(),
    createdAt: timestamps.createdAt,
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  },
  (t) => [
    index('move_orders_mission_idx').on(t.missionId, t.status),
    index('move_orders_message_idx').on(t.messageId),
    uniqueIndex('move_orders_pending_idx')
      .on(t.participationId)
      .where(sql`${t.status} = 'pending'`),
  ],
);
