import type { ProbabilityBasis, ProbabilityContainment } from '@trace/schemas';
import {
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { missions } from './missions';

export const PROBABILITY_MAP_STATUSES = ['ready', 'failed'] as const;

/**
 * One calculation of a mission's probability map (UC-S05). Every change of the inputs makes a new version and the older
 * rows stay (the history: when, and from what); only the latest `ready` one keeps its cells, and it is the one the
 * screen shows and the find is checked against (#602). A `failed` row records an attempt that did not finish and holds
 * no cells.
 */
export const probabilityMaps = pgTable(
  'probability_maps',
  {
    id: uuid().primaryKey().defaultRandom(),
    missionId: uuid('mission_id')
      .notNull()
      .references(() => missions.id, { onDelete: 'cascade' }),
    version: integer().notNull(),
    status: text({ enum: PROBABILITY_MAP_STATUSES }).notNull(),
    /** What the inputs were, to tell that a result is out of date. */
    inputsKey: text('inputs_key').notNull(),
    originLng: doublePrecision('origin_lng').notNull(),
    originLat: doublePrecision('origin_lat').notNull(),
    cellSizeMeters: doublePrecision('cell_size_meters').notNull().default(0),
    radius95Meters: doublePrecision('radius95_meters').notNull().default(0),
    rangeRadiusMeters: doublePrecision('range_radius_meters').notNull().default(0),
    rowProbability: doublePrecision('row_probability').notNull().default(1),
    /** The rest of the world after the coverage searched so far (UC-S06); `row_probability` is as calculated. */
    rowCurrent: doublePrecision('row_current').notNull().default(1),
    terrain: text({ enum: ['ready', 'missing'] })
      .notNull()
      .default('missing'),
    containment: jsonb().$type<ProbabilityContainment[]>().notNull().default([]),
    /** The snapshot of the inputs and parameters (profile, LKP, book table, multipliers). Null on a failure. */
    basis: jsonb().$type<ProbabilityBasis>(),
    computeMs: integer('compute_ms').notNull().default(0),
    error: text(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    /** When the current probabilities last changed: the calculation, or the coverage that lowered some cells. */
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique('probability_maps_mission_version_unique').on(t.missionId, t.version)],
);

/** The cells of a map: `p_initial` as calculated, `p_current` after the coverage that has been searched (UC-S06). */
export const probabilityCells = pgTable(
  'probability_cells',
  {
    mapId: uuid('map_id')
      .notNull()
      .references(() => probabilityMaps.id, { onDelete: 'cascade' }),
    q: integer().notNull(),
    r: integer().notNull(),
    pInitial: doublePrecision('p_initial').notNull(),
    pCurrent: doublePrecision('p_current').notNull(),
    weight: doublePrecision().notNull().default(1),
  },
  (t) => [primaryKey({ columns: [t.mapId, t.q, t.r] })],
);
