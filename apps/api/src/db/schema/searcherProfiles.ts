import type { FitnessLevel, SarExperience, SearcherEquipment, SearcherSkill } from '@trace/domain';
import { pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { timestamps } from './columns';
import { searchers } from './participants';

/**
 * What a searcher tells about themselves for assignment (UC-F18): one row per searcher, kept between missions, and
 * deleted with everything in it when the searcher deletes the profile. The choices are plain text checked by
 * `@trace/schemas`, so the V1 lists can grow without an enum migration.
 */
export const searcherProfiles = pgTable('searcher_profiles', {
  searcherId: uuid('searcher_id')
    .primaryKey()
    .references(() => searchers.id, { onDelete: 'cascade' }),
  fitness: text().$type<FitnessLevel>(),
  experience: text().$type<SarExperience>(),
  skills: text().array().$type<SearcherSkill[]>().notNull().default([]),
  equipment: text().array().$type<SearcherEquipment[]>().notNull().default([]),
  organization: text(),
  links: text().array().notNull().default([]),
  note: text(),
  ...timestamps,
});
