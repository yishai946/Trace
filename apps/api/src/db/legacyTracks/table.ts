import { bigserial, doublePrecision, pgTable, timestamp, uuid } from 'drizzle-orm/pg-core';
import { pointColumn } from '../geometry';
import { trackContext } from '../schema/enums';

/**
 * The stored GPS routes from before decision 103, read once to turn them into hex cells and then dropped. Not part of
 * the schema: no migration creates it, and a database without it has nothing to convert.
 */
export const legacyTrackPoints = pgTable('track_points', {
  id: bigserial({ mode: 'number' }).primaryKey(),
  participationId: uuid('participation_id').notNull(),
  position: pointColumn().notNull(),
  recordedAt: timestamp('recorded_at', { withTimezone: true }).notNull(),
  accuracy: doublePrecision(),
  context: trackContext().notNull(),
});
