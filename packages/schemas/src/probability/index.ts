import { SIGHTING_SOURCES } from '@trace/domain';
import { z } from 'zod';
import { IsoDateTime } from '../datetime';
import { LngLat } from '../geo';

export const PROBABILITY_LEVELS = [0.25, 0.5, 0.75, 0.95] as const;

/** Why a new version of the map was made: what changed since the version before (UC-C19, #599). */
export const PROBABILITY_CHANGE_REASONS = ['lkp_changed', 'profile_changed', 'clues_changed', 'terrain_ready'] as const;

/**
 * Where the missing person was located, against the last map (UC-C16, #599). `probability` is the cell's share as the
 * commander last saw it, and `containment` the share of the cells at least as likely as it: the smallest containment
 * level the place falls in (0.5 means the most likely half of the map). Both are null when the place is beyond the map.
 */
export const ProbabilityLocated = z
  .object({
    version: z.number().int(),
    insideMap: z.boolean(),
    probability: z.number().min(0).max(1).nullable(),
    containment: z.number().min(0).max(1).nullable(),
  })
  .meta({ id: 'ProbabilityLocated' });

/** Where a number comes from: the book (with its page) or our own estimate. */
const ParameterOrigin = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('book'), source: z.object({ printedPage: z.number().int(), pdfPage: z.number().int() }) }),
  z.object({ kind: z.literal('estimate'), reason: z.string() }),
]);

/** The book's dispersion-angle table a map's direction layer stands on. */
const DispersionTableBasis = z.object({
  climate: z.string().nullable(),
  cases: z.number().nullable(),
  /** The book's angles in degrees from the direction of travel: 25, 50, 75 and 95%. */
  anglesDegrees: z.tuple([z.number(), z.number(), z.number(), z.number()]),
  source: z.object({ printedPage: z.number().int(), pdfPage: z.number().int() }),
});

/** One cell of the map, by its axial coordinates on the grid centered on `origin`. */
export const ProbabilityCell = z.object({
  q: z.number().int(),
  r: z.number().int(),
  /** Probability that the missing person is in this cell now: as calculated, lowered by the coverage searched since. */
  p: z.number().min(0).max(1),
  /** Probability that the missing person is in this cell as the map was first calculated, before any coverage. */
  pInitial: z.number().min(0).max(1),
  /** The terrain weight the cell was shared out by; 1 where there was no terrain data. */
  weight: z.number().min(0),
});

/** The smallest set of cells holding `level` of the probability: the cells with `p` of at least `minProbability`. */
export const ProbabilityContainment = z.object({
  level: z.number().min(0).max(1),
  cells: z.number().int(),
  /** Null when the cells do not hold that much: the rest of the world is larger than `1 - level`. */
  minProbability: z.number().min(0).max(1).nullable(),
});

/** The book's table a map stands on: its ground, cases, percentiles and page. */
const DistanceTableBasis = z.object({
  climate: z.string().nullable(),
  terrain: z.string().nullable(),
  subgroup: z.string().nullable(),
  cases: z.number().nullable(),
  /** The book's percentiles in km: 25, 50, 75 and 95. */
  percentilesKm: z.tuple([z.number(), z.number(), z.number(), z.number()]),
  source: z.object({ printedPage: z.number().int(), pdfPage: z.number().int() }),
});

/** What a version of the map was calculated from, for "what is this based on" (UC-C24). */
export const ProbabilityBasis = z.object({
  category: z.string(),
  terrainType: z.string().nullable(),
  lkp: z.object({ position: LngLat, observedAt: IsoDateTime }),
  distance: DistanceTableBasis.extend({
    /**
     * `exact` is the table of the ground the commander named, `replaced` one of another ground because the book has none
     * (a warning, never silent), `default` when no ground was named. Null for a map made before this was kept.
     */
    selection: z.enum(['exact', 'replaced', 'default']).nullable().default(null),
    /** The book's column the commander's ground stands for. */
    requested: z.object({ climate: z.string(), terrain: z.string().nullable() }).nullable().default(null),
    /** How well the table suits Israel: our own rating, not the book's (decision 107). */
    israelFit: z.enum(['strong', 'medium', 'weak']).nullable().default(null),
  }),
  /**
   * In the transition zone between the temperate and the dry climate (UC-C24, #884) the map is the higher of two: the
   * commander's ground (`distance`) and the other climate with the same relief (`alternate`). `scale` is what the higher
   * values were multiplied by so that the total is 1 again. The zone is our own estimate. Null outside the zone.
   */
  transition: z
    .object({
      alternate: DistanceTableBasis,
      scale: z.number().min(0).max(1),
      zone: z.object({ origin: z.literal('estimate'), reason: z.string() }),
    })
    .nullable()
    .default(null),
  /**
   * The direction of travel the map was shaped by (#944, #945): a compass point the commander gave, or the line from the
   * last known point to a known destination. Null when none was given. `table` is null when the book has no
   * dispersion table for the category, so the direction was shown but did not touch the map. The softening of a small
   * sample is our own estimate; `selection` is `replaced` when the table is of another climate than the map's, and `general` when it is the book's pooled table of all subjects, used for a category with none of its own (less precise).
   */
  direction: z
    .object({
      source: z.enum(['travel_direction', 'destination']),
      bearingDegrees: z.number(),
      table: DispersionTableBasis.nullable(),
      selection: z.enum(['exact', 'replaced', 'general']).nullable(),
      /** In the transition zone, the table of the other climate's map when it differs from `table`. */
      alternate: DispersionTableBasis.nullable().default(null),
    })
    .nullable()
    .default(null),
  /**
   * The limit time put on the map (decision 132): places the person could not have reached on foot since the last
   * known point carry no probability. Null for a category that does not walk, or an unknown time. `active` is false
   * once the reach passes the range of the map, so the limit no longer cuts anything. The speed is our own estimate.
   */
  timeLimit: z
    .object({
      reachMeters: z.number(),
      speedKmh: z.number(),
      elapsedMinutes: z.number(),
      active: z.boolean(),
      origin: z.literal('estimate'),
    })
    .nullable()
    .default(null),
  terrain: z.object({
    status: z.enum(['ready', 'missing']),
    classes: z.record(
      z.string(),
      z.object({ multiplier: z.number(), bookShare: z.number().nullable(), localShare: z.number() }),
    ),
    cases: z.number().nullable(),
    origin: ParameterOrigin.nullable(),
    layers: z.object({ slope: z.boolean(), landCover: z.boolean() }),
  }),
  /**
   * The sightings the commander included as clues (UC-C29). The strengths are our own estimates (decision 114);
   * `applied` is false for a clue beyond the edge of the map.
   */
  clues: z
    .array(
      z.object({
        sightingId: z.uuid(),
        source: z.enum(SIGHTING_SOURCES),
        position: LngLat,
        mass: z.number(),
        spreadMeters: z.number(),
        applied: z.boolean(),
        origin: z.literal('estimate'),
      }),
    )
    .default([]),
  /** Experience does not enter the calculation (decision 5 in #582). */
  parametersVersion: z.string(),
});

export const ProbabilityMap = z
  .object({
    version: z.number().int(),
    createdAt: IsoDateTime,
    /** When the probabilities last changed: this calculation, or the coverage searched since (UC-S06). */
    updatedAt: IsoDateTime,
    origin: LngLat,
    cellSizeMeters: z.number(),
    radius95Meters: z.number(),
    rangeRadiusMeters: z.number(),
    /**
     * Whatever is outside the cells: beyond the map edge, and the mass of rings with nowhere to put it. After a search it
     * grows in proportion, since the cells lost probability and the total is 1 again (UC-S06).
     */
    rowProbability: z.number().min(0).max(1),
    /** `ready` when the terrain layers were used; `missing` when the map was made without them (weights of 1). */
    terrain: z.enum(['ready', 'missing']),
    cells: z.array(ProbabilityCell),
    containment: z.array(ProbabilityContainment),
  })
  .meta({ id: 'ProbabilityMap' });

/**
 * `GET /missions/:id/probability`. `missing_input` names what is missing (no map is made then), `pending` is between a
 * change and its calculation, `not_updated` is a failed calculation (the earlier map, if any, is still in `map`).
 */
export const ProbabilityResponse = z
  .object({
    status: z.enum(['ready', 'missing_input', 'pending', 'not_updated']),
    missing: z.array(z.enum(['lkp', 'category', 'distance_table'])),
    /** The terrain loading status now, so the screen can say that terrain data is missing. */
    terrain: z.enum(['none', 'pending', 'ready', 'failed']),
    map: ProbabilityMap.nullable(),
    /** Only for a mission that ended with "located": where, against the last map (#599). */
    located: ProbabilityLocated.extend({ position: LngLat }).optional(),
  })
  .meta({ id: 'ProbabilityResponse' });

export const ProbabilityBasisResponse = z
  .object({ version: z.number().int(), createdAt: IsoDateTime, basis: ProbabilityBasis })
  .meta({ id: 'ProbabilityBasisResponse' });

export type ProbabilityLocated = z.output<typeof ProbabilityLocated>;
export type ProbabilityCell = z.output<typeof ProbabilityCell>;
export type ProbabilityContainment = z.output<typeof ProbabilityContainment>;
export type ProbabilityBasis = z.output<typeof ProbabilityBasis>;
export type ProbabilityMap = z.output<typeof ProbabilityMap>;
export type ProbabilityResponse = z.output<typeof ProbabilityResponse>;
export type ProbabilityBasisResponse = z.output<typeof ProbabilityBasisResponse>;

/** What a calculation asked for by hand came to: a changed map, the same one, or no result. */
export const ProbabilityRecalculation = z.object({ outcome: z.enum(['updated', 'unchanged', 'failed']) });
export type ProbabilityRecalculation = z.infer<typeof ProbabilityRecalculation>;
