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
