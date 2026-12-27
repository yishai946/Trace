import { TERRAIN_TYPES } from '@trace/domain';
import { z } from 'zod';

/**
 * Whether the terrain (elevation, slope, land cover, roads, trails, water) of a mission's area is loaded. The terrain
 * is loaded in the background after the mission starts, so the probability map shows that data is missing, instead of
 * hiding it, while the status is `pending` or `failed`; `none` means nothing was requested yet.
 */
export const TerrainStatus = z
  .object({
    status: z.enum(['none', 'pending', 'ready', 'failed']),
    /** Why the last load failed; null otherwise. */
    error: z.string().nullable(),
  })
  .meta({ id: 'TerrainStatus' });
export type TerrainStatus = z.output<typeof TerrainStatus>;

/** GET /api/admin/ground-type: the point whose ground type is asked for, before there is a mission. */
export const GroundTypeQuery = z.object({
  lng: z.coerce.number().min(-180).max(180),
  lat: z.coerce.number().min(-90).max(90),
});

/**
 * The ground type worked out from the mission's last known point (decision 127), or null while the terrain is not
 * loaded or says too little. It applies when the commander has not chosen a ground type.
 */
export const GroundType = z
  .object({
    inferred: z.enum(TERRAIN_TYPES).nullable(),
    /** A line for the commander on why; null when nothing was inferred. */
    reason: z.string().nullable(),
  })
  .meta({ id: 'GroundType' });
export type GroundType = z.output<typeof GroundType>;
