import { and, eq, isNull, ne, notInArray } from 'drizzle-orm';
import type { Db } from '../../db';
import { participations, polygons } from '../../db/schema';

/**
 * How big a wave of areas is (decision 134, follow-up): one area for each searcher on the mission and half as many again
 * in reserve, so a searcher who finishes goes on at once. These numbers are our estimate; they live only here.
 */
export const WAVE = {
  /** Reserve areas, as a share of the searchers. */
  reserve: 0.5,
  /** The wave when nobody has joined the mission yet. */
  withoutSearchers: 8,
} as const;

export interface WaveInputs {
  /** Searchers on the mission who have not left. */
  searchers: number;
  /** Saved areas nobody searches yet: they count against the new wave, so it does not pile up on a full reserve. */
  freeAreas: number;
  /** Free areas being replaced: at least as many are proposed. */
  replacing?: number;
}

/** The areas the mission has and the searchers it has, which size a wave. */
export async function waveInputsOf(db: Db, missionId: string, replacing: string[] = []): Promise<WaveInputs> {
  const [people, areas] = await Promise.all([
    db
      .select({ id: participations.id })
      .from(participations)
      .where(and(eq(participations.missionId, missionId), ne(participations.status, 'ended'))),
    db
      .select({ id: polygons.id })
      .from(polygons)
      .where(
        and(
          eq(polygons.missionId, missionId),
          eq(polygons.status, 'unassigned'),
          isNull(polygons.deletedAt),
          replacing.length > 0 ? notInArray(polygons.id, replacing) : undefined,
        ),
      ),
  ]);
  return {
    searchers: people.length,
    freeAreas: areas.length,
    ...(replacing.length > 0 ? { replacing: replacing.length } : {}),
  };
}

/** How many areas to propose now: what the searchers call for, less the free areas already saved, plus what was asked. */
export function waveSizeOf({ searchers, freeAreas, replacing = 0 }: WaveInputs, more: number): number {
  const wanted = searchers > 0 ? Math.ceil(searchers * (1 + WAVE.reserve)) : WAVE.withoutSearchers;
  return Math.max(replacing, wanted - freeAreas) + more;
}
