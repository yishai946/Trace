import { PointGeometry } from '@trace/schemas';
import type { LngLat } from '@trace/geo';
import { and, asc, desc, eq } from 'drizzle-orm';
import type { Db, Tx } from '../../db';
import { asGeoJson } from '../../db/geometry';
import { lkpPoints, missions, sightings } from '../../db/schema';
import { MIN_REACH_METERS, reachSince, type Reach, type SightingSource } from '@trace/domain';
import { inferredGround } from '../terrain/terrain.ground';
import { terrainStatusOf } from '../terrain/terrain.mission';
import { headingFrom, headingKey, type Heading } from './probability.direction';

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
  /** How far the person can have walked since the last known point; null when time gives no limit. */
  reach: Reach | null;
  /** The moment the inputs were read at; the reach is as of then. */
  now: Date;
  terrainStatus: 'none' | 'pending' | 'ready' | 'failed';
}

/** A reach this wide is past every map's range, so it counts as no limit and the key stops changing with time. */
const OPEN_REACH_METERS = 150_000;
const KEY_STEP = 1.15;

function reachOf(category: string | null, mobility: string | null, observedAt: Date | null, now: Date): Reach | null {
  if (!category || !observedAt) return null;
  const reach = reachSince({ categoryId: category, mobility, elapsedMs: now.getTime() - observedAt.getTime() });
  return reach && reach.meters < OPEN_REACH_METERS ? reach : null;
}

/** The reach in steps of about 15%, so the map is made again when the limit has moved enough to show, not every minute. */
function reachKey(reach: Reach | null): string {
  if (!reach) return 'open';
  return String(Math.floor(Math.log(reach.meters / MIN_REACH_METERS) / Math.log(KEY_STEP)));
}

export async function readInputs(
  db: Db | Tx,
  missionId: string,
  now: Date = new Date(),
): Promise<ProbabilityInputs | null> {
  const [mission] = await db
    .select({
      status: missions.status,
      category: missions.lpbCategory,
      terrainType: missions.terrainType,
      travelDirection: missions.travelDirection,
      mobility: missions.mobility,
      destinationPosition: asGeoJson(missions.destinationPosition),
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
    heading: headingFrom({
      travelDirection: mission.travelDirection,
      destination: mission.destinationPosition
        ? PointGeometry.parse(JSON.parse(mission.destinationPosition)).coordinates
        : null,
      origin: lkp ? PointGeometry.parse(JSON.parse(lkp.position)).coordinates : null,
    }),
    reach: reachOf(mission.category, mission.mobility, lkp?.observedAt ?? null, now),
    now,
    terrainStatus: (await terrainStatusOf(db, missionId)).status,
  };
}

/** Which inputs a map cannot be made without. The distance table is checked by the calculation itself. */
export function missingOf(inputs: ProbabilityInputs): MissingInput[] {
  return [...(inputs.lkp ? [] : (['lkp'] as const)), ...(inputs.categoryId ? [] : (['category'] as const))];
}

/** A change of any of these makes the stored map out of date. The direction is among them; the time limit is, in steps; the destination text is not. */
export function inputsKeyOf(inputs: ProbabilityInputs): string {
  const terrain = inputs.terrainStatus === 'ready' ? 'terrain' : 'no-terrain';
  const heading = headingKey(inputs.heading);
  const clues = inputs.clues.map((clue) => `${clue.id}@${clue.position.join(',')}`).join(';');
  return [
    inputs.lkp?.id,
    inputs.lkp?.position.join(','),
    inputs.categoryId,
    inputs.terrainType,
    heading,
    reachKey(inputs.reach),
    terrain,
    clues,
  ].join('|');
}

/**
 * Whether the inputs differ from a map's only because time has passed: read as of the moment the map was made, they are
 * the ones it was made from. Such a map is not waiting for anything the commander did; the periodic check makes it
 * again when the time limit still cuts it (decision 132).
 */
export async function onlyTimePassed(
  db: Db | Tx,
  missionId: string,
  map: { inputsKey: string; createdAt: Date },
): Promise<boolean> {
  const then = await readInputs(db, missionId, map.createdAt);
  // A map made with no limit (a last known point stamped just ahead of the server's clock) is not one time overtook:
  // time only widens a limit, it never adds one.
  return !!then?.reach && inputsKeyOf(then) === map.inputsKey;
}
