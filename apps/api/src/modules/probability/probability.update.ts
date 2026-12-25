import { cellKey, updateForCoverage, type HexCell } from '@trace/geo';
import { and, desc, eq } from 'drizzle-orm';
import type { Db } from '../../db';
import { missions, probabilityCells, probabilityMaps } from '../../db/schema';
import type { ServiceDeps } from '../serviceDeps';
import { containmentOf } from './probability.compute';
import { coveredAreasOf, podsOf, type CoverageGrid } from './probability.coverage';

/** Rows written in one statement, below the parameter limit of the driver. */
export const CELLS_PER_INSERT = 2000;

/** The cells of a map after the coverage searched so far, and the rest of the world with them. */
export interface CurrentProbabilities {
  probabilities: number[];
  rowCurrent: number;
}

/**
 * The probabilities of a map's cells after the coverage that has been searched (UC-S06): each searched cell loses its
 * probability of detection and the map is divided by its new total. `p_initial` is not touched.
 */
export async function currentProbabilities(
  db: Db,
  missionId: string,
  map: {
    grid: CoverageGrid & { terrainReady: boolean };
    cells: readonly { cell: HexCell; p: number }[];
    rowProbability: number;
  },
): Promise<CurrentProbabilities> {
  const areas = await coveredAreasOf(db, missionId, map.grid);
  const pods = await podsOf(db, areas, map.grid);
  const result = updateForCoverage(
    map.cells.map(({ p }) => p),
    map.cells.map(({ cell }) => pods.get(cellKey(cell)) ?? 0),
    map.rowProbability,
  );
  return { probabilities: result.probabilities, rowCurrent: result.rowProbability };
}

const SAME = 1e-9;

/**
 * Brings the latest map up to date with the coverage searched since it was calculated or last updated (UC-S06), without
 * a new version: only `p_current`, the rest of the world and the containment sets change, in one transaction under the
 * mission lock. Returns what to publish, or null when nothing moved (no new coverage, or the map is gone or ended).
 */
export async function updateForSearch(
  deps: Pick<ServiceDeps, 'db'>,
  missionId: string,
): Promise<{ version: number; createdAt: Date; updatedAt: Date } | null> {
  const { db } = deps;
  const [map] = await db
    .select()
    .from(probabilityMaps)
    .where(and(eq(probabilityMaps.missionId, missionId), eq(probabilityMaps.status, 'ready')))
    .orderBy(desc(probabilityMaps.version))
    .limit(1);
  if (!map) return null;
  const stored = await db.select().from(probabilityCells).where(eq(probabilityCells.mapId, map.id));
  const cells = stored.map((row) => ({ cell: { q: row.q, r: row.r }, p: row.pInitial, weight: row.weight }));
  const next = await currentProbabilities(db, missionId, {
    grid: { origin: [map.originLng, map.originLat], size: map.cellSizeMeters, terrainReady: map.terrain === 'ready' },
    cells,
    rowProbability: map.rowProbability,
  });
  const moved =
    Math.abs(next.rowCurrent - map.rowCurrent) > SAME ||
    stored.some((row, index) => Math.abs((next.probabilities[index] ?? 0) - row.pCurrent) > SAME);
  if (!moved) return null;
  return db.transaction(async (tx) => {
    await tx.select({ id: missions.id }).from(missions).where(eq(missions.id, missionId)).for('update');
    const [latest] = await tx
      .select({ id: probabilityMaps.id })
      .from(probabilityMaps)
      .where(and(eq(probabilityMaps.missionId, missionId), eq(probabilityMaps.status, 'ready')))
      .orderBy(desc(probabilityMaps.version))
      .limit(1);
    if (latest?.id !== map.id) return null; // a newer map came meanwhile; it was made with the coverage of its time
    const rows = stored.map((row, index) => ({ ...row, pCurrent: next.probabilities[index] ?? 0 }));
    await tx.delete(probabilityCells).where(eq(probabilityCells.mapId, map.id));
    for (let at = 0; at < rows.length; at += CELLS_PER_INSERT) {
      await tx.insert(probabilityCells).values(rows.slice(at, at + CELLS_PER_INSERT));
    }
    const [updated] = await tx
      .update(probabilityMaps)
      .set({
        rowCurrent: next.rowCurrent,
        containment: containmentOf(rows.map((row) => ({ p: row.pCurrent }))),
        updatedAt: new Date(),
      })
      .where(eq(probabilityMaps.id, map.id))
      .returning({ updatedAt: probabilityMaps.updatedAt });
    return updated ? { version: map.version, createdAt: map.createdAt, updatedAt: updated.updatedAt } : null;
  });
}
