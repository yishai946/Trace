import { index, pgTable, primaryKey, timestamp, uuid } from 'drizzle-orm/pg-core';
import { seenKind } from './enums';
import { users } from './auth';
import { missions } from './missions';

/**
 * What a commander dealt with, per commander and mission (#444): the reports and sightings they saw, the SOS they
 * acknowledged. `itemId` is the id of a report, sighting or SOS, which live in different tables, so it has no
 * foreign key; a mission's rows go with the mission.
 */
export const commanderSeen = pgTable(
  'commander_seen',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    missionId: uuid('mission_id')
      .notNull()
      .references(() => missions.id, { onDelete: 'cascade' }),
    kind: seenKind().notNull(),
    itemId: uuid('item_id').notNull(),
    markedAt: timestamp('marked_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.missionId, t.kind, t.itemId] }),
    index('commander_seen_mission_idx').on(t.missionId),
  ],
);
