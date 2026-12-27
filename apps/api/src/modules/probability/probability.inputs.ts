import { PointGeometry } from '@trace/schemas';
import type { LngLat } from '@trace/geo';
import { and, asc, desc, eq } from 'drizzle-orm';
import type { Db, Tx } from '../../db';
import { asGeoJson } from '../../db/geometry';
import { lkpPoints, missions, sightings } from '../../db/schema';
import { TRAVEL_DIRECTIONS, compassBearing, type SightingSource } from '@trace/domain';
import { inferredGround } from '../terrain/terrain.ground';
import { terrainStatusOf } from '../terrain/terrain.mission';
import type { Heading } from './probability.direction';

export type MissingInput = 'lkp' | 'category' | 'distance_table';

/** What the map is calculated from. */
/** A sighting the commander included in the heat map (UC-C29). */
export interface ClueInput {
  id: string;
  source: SightingSource;
  position: LngLat;
}

export interface ProbabilityInputs {
  ended: boolean;
  clues: ClueInput[];
  lkp: { id: string; position: LngLat; observedAt: Date } | null;
  categoryId: string | null;
  terrainType: string | null;
  /** The direction the person is known to have gone in, from the mission's profile; null when none was given. */
  heading: Heading | null;
  terrainStatus: 'none' | 'pending' | 'ready' | 'failed';
}

/** The commander's compass point as a bearing; a stored value that is not one of the eight is ignored. */
function headingOf(travelDirection: string | null): Heading | null {
  const direction = TRAVEL_DIRECTIONS.find((candidate) => candidate === travelDirection);
  return direction ? { source: 'travel_direction', bearingDegrees: compassBearing(direction) } : null;
}

export async function readInputs(db: Db | Tx, missionId: string): Promise<ProbabilityInputs | null> {
  const [mission] = await db
    .select({
      status: missions.status,
      category: missions.lpbCategory,
      terrainType: missions.terrainType,
      travelDirection: missions.travelDirection,
    })
    .from(missions)
    .where(eq(missions.id, missionId));
  if (!mission) return null;
  const [lkp] = await db
    .select({ id: lkpPoints.id, position: asGeoJson(lkpPoints.position), observedAt: lkpPoints.observedAt })
    .from(lkpPoints)
    .where(eq(lkpPoints.missionId, missionId))
    .orderBy(desc(lkpPoints.createdAt))
    .limit(1);
  const clues = await db
    .select({ id: sightings.id, source: sightings.source, position: asGeoJson(sightings.position) })
    .from(sightings)
    .where(and(eq(sightings.missionId, missionId), eq(sightings.heatmapIncluded, true)))
    .orderBy(asc(sightings.createdAt), asc(sightings.id));
  return {
    ended: mission.status.startsWith('ended'),
    clues: clues.map((clue) => ({
      id: clue.id,
      source: clue.source,
      position: PointGeometry.parse(JSON.parse(clue.position)).coordinates,
    })),
    lkp: lkp
      ? { id: lkp.id, position: PointGeometry.parse(JSON.parse(lkp.position)).coordinates, observedAt: lkp.observedAt }
      : null,
    categoryId: mission.category,
    // The commander's choice wins; without one the ground comes from the last known point (decision 127).
    terrainType: mission.terrainType ?? (await inferredGround(db, missionId))?.type ?? null,
    heading: headingOf(mission.travelDirection),
    terrainStatus: (await terrainStatusOf(db, missionId)).status,
  };
}

/** Which inputs a map cannot be made without. The distance table is checked by the calculation itself. */
export function missingOf(inputs: ProbabilityInputs): MissingInput[] {
  return [...(inputs.lkp ? [] : (['lkp'] as const)), ...(inputs.categoryId ? [] : (['category'] as const))];
}

/** A change of any of these makes the stored map out of date. Mobility, direction and destination are not among them. */
export function inputsKeyOf(inputs: ProbabilityInputs): string {
  const terrain = inputs.terrainStatus === 'ready' ? 'terrain' : 'no-terrain';
  const heading = inputs.heading
    ? `${inputs.heading.source}:${inputs.heading.bearingDegrees.toFixed(1)}`
    : 'no-heading';
  const clues = inputs.clues.map((clue) => `${clue.id}@${clue.position.join(',')}`).join(';');
  return [
    inputs.lkp?.id,
    inputs.lkp?.position.join(','),
    inputs.categoryId,
    inputs.terrainType,
    heading,
    terrain,
    clues,
  ].join('|');
}
