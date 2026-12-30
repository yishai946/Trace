import { doublePrecision, boolean, index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { pointColumn, polygonColumn } from '../geometry';
import { timestamps } from './columns';
import { lkpDecision, missionStatus, polygonStatus, sightingSource } from './enums';
import { users } from './auth';

export const missions = pgTable('missions', {
  id: uuid().primaryKey().defaultRandom(),
  /** The admin who created the mission (decision 118); null for a mission a commander created before that. */
  createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  /** The commander the admin assigned: the only one who manages the mission (spec §3). */
  commanderId: uuid('commander_id')
    .notNull()
    .references(() => users.id),
  name: text().notNull(),
  status: missionStatus().notNull().default('active'),
  joinCode: text('join_code').notNull().unique(),
  missingPersonName: text('missing_person_name'),
  missingPersonAge: integer('missing_person_age'),
  disappearedAt: timestamp('disappeared_at', { withTimezone: true }),
  description: text(),
  additionalInfo: text('additional_info'),
  /**
   * The behavioural profile (UC-C21). The values are checked at the API boundary against the lists in
   * `@trace/domain`; null is "not set" and, for the category, "unknown".
   */
  lpbCategory: text('lpb_category'),
  terrainType: text('terrain_type'),
  mobility: text(),
  destination: text(),
  /** Where the known destination is (#945). Optional: a destination without it is information only. */
  destinationPosition: pointColumn('destination_position'),
  travelDirection: text('travel_direction'),
  rallyPoint: pointColumn('rally_point').notNull(),
  /** Where, when and (optionally) with what note the missing person was located; set with `ended_located` (UC-C16). */
  locatedPosition: pointColumn('located_position'),
  locatedAt: timestamp('located_at', { withTimezone: true }),
  locatedNote: text('located_note'),
  /** Why the search was stopped, and the commander's note; set with `ended_stopped` (UC-C17). */
  stopReason: text('stop_reason'),
  stopNote: text('stop_note'),
  /** When the commander ended the mission. */
  endedAt: timestamp('ended_at', { withTimezone: true }),
  ...timestamps,
});

/**
 * The missing person's photo (UC-C02), at most one per mission. The image is in the bucket (`missionPhotoKey`); the
 * row keeps its type and version.
 */
export const missionPhotos = pgTable('mission_photos', {
  missionId: uuid('mission_id')
    .primaryKey()
    .references(() => missions.id, { onDelete: 'cascade' }),
  contentType: text('content_type').notNull(),
  ...timestamps,
});

/**
 * A possible position of the missing person (UC-C04, UC-F10): place, time, short description and source (decision 61).
 * It never becomes the LKP by itself: when it is later than the current LKP the commander is asked (decisions 59, 63).
 */
export const sightings = pgTable(
  'sightings',
  {
    id: uuid().primaryKey().defaultRandom(),
    missionId: uuid('mission_id')
      .notNull()
      .references(() => missions.id, { onDelete: 'cascade' }),
    /** Who reported it: the commander (UC-C04) or a searcher in the mission (UC-F10). */
    reportedBy: uuid('reported_by')
      .notNull()
      .references(() => users.id),
    source: sightingSource().notNull(),
    position: pointColumn().notNull(),
    observedAt: timestamp('observed_at', { withTimezone: true }).notNull(),
    description: text(),
    /** The commander's answer to the LKP suggestion; null while undecided or never suggested. */
    lkpDecision: lkpDecision('lkp_decision'),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    /** The commander included it in the heat map as a clue (UC-C29, decision 114). Never the sighting that is the LKP. */
    heatmapIncluded: boolean('heatmap_included').notNull().default(false),
    createdAt: timestamps.createdAt,
  },
  (t) => [index('sightings_mission_idx').on(t.missionId, t.createdAt)],
);

/** Every LKP the commander set. The newest is the current one; older ones stay as history (UC-C04). */
export const lkpPoints = pgTable(
  'lkp_points',
  {
    id: uuid().primaryKey().defaultRandom(),
    missionId: uuid('mission_id')
      .notNull()
      .references(() => missions.id, { onDelete: 'cascade' }),
    position: pointColumn().notNull(),
    observedAt: timestamp('observed_at', { withTimezone: true }).notNull(),
    /** The sighting this LKP came from; null for the LKP set when the mission was created. */
    sightingId: uuid('sighting_id').references(() => sightings.id),
    /** Who set it; null for points saved before this was recorded. */
    setBy: uuid('set_by').references(() => users.id),
    createdAt: timestamps.createdAt,
  },
  (t) => [index('lkp_points_mission_idx').on(t.missionId, t.createdAt)],
);

/**
 * Search polygons. Deleting only sets `deleted_at`: routes, reports and coverage that refer to the polygon stay in the
 * mission history (decision 36).
 */
export const polygons = pgTable(
  'polygons',
  {
    id: uuid().primaryKey().defaultRandom(),
    missionId: uuid('mission_id')
      .notNull()
      .references(() => missions.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    status: polygonStatus().notNull().default('unassigned'),
    geometry: polygonColumn().notNull(),
    /**
     * Where this polygon's hex grid is anchored (cell 0,0 is centered here): its first vertex, saved when its Coverage
     * is first counted. Kept with the polygon, so editing the boundary does not move the grid and covered cells stay
     * where they were. Null until then; the first vertex is used.
     */
    gridOrigin: pointColumn('grid_origin'),
    /** Coverage Estimate in whole percent (UC-S02); null until the first Searching point is counted. */
    coverage: integer(),
    /** The probability the area held when its boundary was drawn; null when there was no probability map. */
    poaAtCreation: doublePrecision('poa_at_creation'),
    ...timestamps,
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => [index('polygons_geometry_idx').using('gist', t.geometry)],
);
