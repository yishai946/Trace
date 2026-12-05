import { POLYGON_STATUSES } from '@trace/domain';
import { z } from 'zod';
import { IsoDateTime } from '../datetime';
import { LngLat, MultiPolygonGeometry, PolygonGeometry } from '../geo';

export const PolygonStatus = z.enum(POLYGON_STATUSES).meta({ id: 'PolygonStatus' });

/** A polygon's name, shown on the map and in the Inspector. */
const PolygonName = z.string().trim().min(1).max(60);

export const MissionPolygon = z
  .object({
    id: z.uuid(),
    missionId: z.uuid(),
    /** Given by the commander, or "פוליגון N" from the server until renamed. */
    name: z.string(),
    status: PolygonStatus,
    /** Coverage estimate in percent, computed from search routes; null before any searching. Never set by hand. */
    coverage: z.number().min(0).max(100).nullable(),
    /** Assigned searchers whose search task is still open (not finished). While above zero the polygon cannot be deleted. */
    activeSearchers: z.number().int().min(0),
    geometry: PolygonGeometry,
    createdAt: IsoDateTime,
    updatedAt: IsoDateTime,
  })
  .meta({ id: 'MissionPolygon' });

export const MissionPolygonList = z.array(MissionPolygon).meta({ id: 'MissionPolygonList' });

/** The ground searched so far in one polygon, cut to the polygon's boundary (UC-S02), for the map to draw. */
export const CoverageArea = z
  .object({
    polygonId: z.uuid(),
    geometry: z.union([PolygonGeometry, MultiPolygonGeometry]),
  })
  .meta({ id: 'CoverageArea' });

/** A cell of a polygon's hex grid (axial coordinates) and how many different searchers covered it. */
export const CoverageCell = z
  .object({ q: z.number().int(), r: z.number().int(), visitors: z.number().int().min(1) })
  .meta({ id: 'CoverageCell' });

/**
 * The covered cells of one polygon (UC-S02). The grid is not sent: it is computed from the polygon and `origin` (cell
 * 0,0 is centered there, 4 m circumradius), so only covered cells cost storage and transfer.
 */
export const PolygonCoverageCells = z
  .object({ polygonId: z.uuid(), origin: LngLat, cells: z.array(CoverageCell) })
  .meta({ id: 'PolygonCoverageCells' });

export const PolygonCoverageCellsList = z.array(PolygonCoverageCells).meta({ id: 'PolygonCoverageCellsList' });
export type PolygonCoverageCells = z.infer<typeof PolygonCoverageCells>;

export const CoverageAreaList = z.array(CoverageArea).meta({ id: 'CoverageAreaList' });
export type CoverageArea = z.infer<typeof CoverageArea>;

// Request bodies with defaults or transforms have no OpenAPI component id: their input and output differ.
// A blank name on create means "give it the default name".
export const CreatePolygonBody = z.object({
  geometry: PolygonGeometry,
  name: z
    .string()
    .trim()
    .max(60)
    .transform((value) => value || undefined)
    .optional(),
});

export const UpdatePolygonBody = z
  .object({
    geometry: PolygonGeometry.optional(),
    name: PolygonName.optional(),
    /** Saves a boundary that leaves active searchers outside, after the commander saw the warning (UC-C06). */
    confirmSearchersOutside: z.boolean().default(false),
  })
  .refine((body) => body.geometry !== undefined || body.name !== undefined, {
    message: 'Nothing to update: send geometry or name',
  });

/** Marks a polygon Completed, or returns a Completed one to Active (UC-C07). */
export const SetPolygonStatusBody = z.object({
  status: z.enum(['active', 'completed']),
  /** Completes a polygon that has active searchers, after the commander saw the warning (decision 56). */
  confirmActiveSearchers: z.boolean().default(false),
  /** With `active`: sets the finished tasks of the polygon's assigned searchers back to ready and messages them. */
  restartSearchers: z.boolean().default(false),
});

export const PolygonParams = z.object({ missionId: z.uuid(), polygonId: z.uuid() });

/** `details` of a SEARCHERS_OUTSIDE_POLYGON error. */
export const SearchersOutsideDetails = z
  .object({
    searchers: z.array(
      z.object({
        participantId: z.uuid(),
        callsign: z.number().int(),
        name: z.string(),
        meters: z.number().min(0),
      }),
    ),
  })
  .meta({ id: 'SearchersOutsideDetails' });

/** `details` of a SEARCHER_OFFLINE error: the Offline searchers the new boundary would leave outside. */
export const SearcherOfflineDetails = z
  .object({
    searchers: z.array(z.object({ participantId: z.uuid(), callsign: z.number().int(), name: z.string() })),
  })
  .meta({ id: 'SearcherOfflineDetails' });

/** `details` of a POLYGON_SEARCHERS_ACTIVE error: the searchers whose tasks Completed would end. */
export const ActiveSearchersDetails = z
  .object({
    searchers: z.array(z.object({ participantId: z.uuid(), callsign: z.number().int(), name: z.string() })),
  })
  .meta({ id: 'ActiveSearchersDetails' });

export type PolygonStatus = z.infer<typeof PolygonStatus>;
export type MissionPolygon = z.infer<typeof MissionPolygon>;
export type CreatePolygonBody = z.input<typeof CreatePolygonBody>;
export type UpdatePolygonBody = z.input<typeof UpdatePolygonBody>;
export type SearcherOfflineDetails = z.infer<typeof SearcherOfflineDetails>;
export type SearchersOutsideDetails = z.infer<typeof SearchersOutsideDetails>;
export type SetPolygonStatusBody = z.input<typeof SetPolygonStatusBody>;
export type ActiveSearchersDetails = z.infer<typeof ActiveSearchersDetails>;
