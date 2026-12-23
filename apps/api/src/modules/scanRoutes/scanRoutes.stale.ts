import { inArray } from 'drizzle-orm';
import type { Tx } from '../../db';
import { scanRoutes } from '../../db/schema';

/** The routes of these polygons no longer fit: a boundary or an assignment changed (UC-C27). */
export async function markScanRoutesStale(tx: Tx, polygonIds: readonly (string | null)[]): Promise<void> {
  const ids = polygonIds.filter((id): id is string => id !== null);
  if (ids.length > 0) await tx.update(scanRoutes).set({ stale: true }).where(inArray(scanRoutes.polygonId, ids));
}
