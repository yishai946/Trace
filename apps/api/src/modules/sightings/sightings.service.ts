import { canChangeLkp, canReportSighting, isLkpCandidate } from '@trace/domain';
import {
  PointGeometry,
  type CreateSightingBody,
  type Lkp,
  type LkpDecision,
  type LkpDecisionResult,
  type Sighting,
  type TimelineEvent,
} from '@trace/schemas';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import type { z } from 'zod';
import type { Db } from '../../db';
import { asGeoJson } from '../../db/geometry';
import { lkpPoints, participations, searchers, sightings, users } from '../../db/schema';
import { AppError, notFound, missionEnded, participationEnded } from '../../errors';
import type { Actor } from '../../auth/auth.plugin';
import { lockMission } from '../lockMission';
import { requestProbability } from '../probability';
import { requestTerrainForMission } from '../terrain/terrain.mission';
import type { ServiceDeps } from '../serviceDeps';
import { recordEvent } from '../timeline/timeline.service';

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
export type CreateSightingInput = z.output<typeof CreateSightingBody> & {
  missionId: string;
  reportedBy: string;
  /** The reporting searcher's profile; null when the commander reports. */
  searcherId: string | null;
  /** Who adds it, for the Timeline. */
  actor: Actor;
};

interface CurrentLkp {
  position: string;
  observedAt: Date;
}

const toLkp = (lkp: CurrentLkp): Lkp => ({
  position: PointGeometry.parse(JSON.parse(lkp.position)),
  observedAt: lkp.observedAt.toISOString(),
});

const sightingColumns = {
  id: sightings.id,
  missionId: sightings.missionId,
  // The order the mission's sightings were added: 1, 2, …
  number: sql<number>`(row_number() over (partition by ${sightings.missionId} order by ${sightings.createdAt}, ${sightings.id}))::int`,
  position: asGeoJson(sightings.position),
  observedAt: sightings.observedAt,
  description: sightings.description,
  source: sightings.source,
  reporterId: sightings.reportedBy,
  reporterRole: users.role,
  reporterName: users.name,
  callsign: participations.callsign,
  lkpDecision: sightings.lkpDecision,
  heatmapIncluded: sightings.heatmapIncluded,
  createdAt: sightings.createdAt,
};

// A searcher's callsign is per mission, so the join to participations is on the sighting's mission.
const selectSightings = (db: Db | Tx) =>
  db
    .select(sightingColumns)
    .from(sightings)
    .innerJoin(users, eq(users.id, sightings.reportedBy))
    .leftJoin(searchers, eq(searchers.userId, sightings.reportedBy))
    .leftJoin(
      participations,
      and(eq(participations.searcherId, searchers.id), eq(participations.missionId, sightings.missionId)),
    )
    .$dynamic();
type SightingRow = Awaited<ReturnType<typeof selectSightings>>[number];

export function toSighting(row: SightingRow, current: CurrentLkp | undefined): Sighting {
  return {
    id: row.id,
    missionId: row.missionId,
    number: row.number,
    position: PointGeometry.parse(JSON.parse(row.position)),
    observedAt: row.observedAt.toISOString(),
    description: row.description,
    source: row.source,
    reportedBy: { role: row.reporterRole, name: row.reporterName, callsign: row.callsign },
    lkpDecision: row.lkpDecision,
    lkpCandidate: isLkpCandidate(row, current?.observedAt ?? null),
    inHeatmap: row.heatmapIncluded,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function currentLkp(db: Db | Tx, missionId: string): Promise<CurrentLkp | undefined> {
  const [row] = await db
    .select({ position: asGeoJson(lkpPoints.position), observedAt: lkpPoints.observedAt })
    .from(lkpPoints)
    .where(eq(lkpPoints.missionId, missionId))
    .orderBy(desc(lkpPoints.createdAt))
    .limit(1);
  return row;
}

/**
 * The time a row is stamped inside the mission lock. `now()` is the transaction's start, so a request that started
 * earlier but got the lock later would look older; `clock_timestamp()` is read after the lock is held, so the stamps
 * follow the order the changes were committed. "Newest created_at" is the current LKP and orders sighting numbers.
 */
const lockedAt = sql<Date>`clock_timestamp()`;

/** Locks the mission row so concurrent LKP changes in one mission run one after another. */
export const lockLkp = (tx: Tx, missionId: string) =>
  lockMission(tx, missionId, {
    allowed: canChangeLkp,
    refusal: () => missionEnded('LKP and sightings of an ended mission cannot be changed'),
  });

/**
 * The mission's sightings, oldest first. The route's access check has already answered 404 for an unknown mission.
 * The row number is computed over the whole mission before the query filters, so it is stable.
 */
export async function listSightings(db: Db, missionId: string): Promise<Sighting[]> {
  const current = await currentLkp(db, missionId);
  const rows = await selectSightings(db)
    .where(eq(sightings.missionId, missionId))
    .orderBy(asc(sightings.createdAt), asc(sightings.id));
  return rows.map((row) => toSighting(row, current));
}

/** The sightings one user added to the mission, oldest first, numbered as in the mission's list (UC-F17). */
export async function listOwnSightings(
  db: Db,
  { missionId, userId }: { missionId: string; userId: string },
): Promise<Sighting[]> {
  const current = await currentLkp(db, missionId);
  // Numbers come from a window over the whole mission, so select its rows and keep the user's.
  const rows = await selectSightings(db)
    .where(eq(sightings.missionId, missionId))
    .orderBy(asc(sightings.createdAt), asc(sightings.id));
  return rows.filter((row) => row.reporterId === userId).map((row) => toSighting(row, current));
}

export async function findSighting(tx: Tx, missionId: string, sightingId: string): Promise<SightingRow> {
  // Numbers come from a window over the mission, so select its rows and pick one.
  const rows = await selectSightings(tx).where(eq(sightings.missionId, missionId));
  const row = rows.find((candidate) => candidate.id === sightingId);
  if (!row) throw notFound('Sighting');
  return row;
}

/** The sighting already saved under this id, null when there is none; 409 when it belongs to another reporter or mission. */
async function savedSighting(
  tx: Tx,
  id: string,
  input: { missionId: string; reportedBy: string },
): Promise<Sighting | null> {
  const [existing] = await tx
    .select({ missionId: sightings.missionId, reportedBy: sightings.reportedBy })
    .from(sightings)
    .where(eq(sightings.id, id));
  if (!existing) return null;
  if (existing.missionId !== input.missionId || existing.reportedBy !== input.reportedBy) {
    throw new AppError(409, 'SIGHTING_ID_TAKEN', 'This sighting id is already used');
  }
  const row = await findSighting(tx, input.missionId, id);
  return toSighting(row, await currentLkp(tx, input.missionId));
}

/**
 * Adds a sighting (UC-C04 by the commander, UC-F10 by a searcher). It shows on the map at once and never becomes the
 * LKP by itself (decision 59). A searcher must still take part in the mission (not ended). The phone makes the id, so
 * the same id again from the same reporter and mission returns the saved sighting with `created: false`; an id that
 * belongs to another reporter or mission is refused.
 */
export async function createSighting(
  { db, realtime }: ServiceDeps,
  input: CreateSightingInput,
): Promise<{ sighting: Sighting; created: boolean }> {
  const result = await db.transaction(async (tx) => {
    // A sighting already saved is answered as saved even if the mission ended since: the answer was lost, and
    // refusing the retry would leave it stuck in the phone's queue.
    const saved = input.id ? await savedSighting(tx, input.id, input) : null;
    if (saved) return { sighting: saved, created: false, event: null };
    await lockLkp(tx, input.missionId);
    if (input.searcherId !== null) {
      const [participation] = await tx
        .select({ status: participations.status })
        .from(participations)
        .where(and(eq(participations.missionId, input.missionId), eq(participations.searcherId, input.searcherId)));
      if (!participation) throw notFound('Mission');
      if (!canReportSighting(participation.status)) {
        throw participationEnded();
      }
    }
    const [inserted] = await tx
      .insert(sightings)
      .values({
        id: input.id,
        missionId: input.missionId,
        reportedBy: input.reportedBy,
        source: input.source,
        position: input.position,
        observedAt: new Date(input.observedAt),
        description: input.description,
        createdAt: lockedAt,
      })
      .onConflictDoNothing({ target: sightings.id })
      .returning({ id: sightings.id });
    if (inserted) {
      const row = await findSighting(tx, input.missionId, inserted.id);
      const event = await recordEvent(tx, {
        missionId: input.missionId,
        actor: input.actor,
        type: 'sighting.added',
        subject: { kind: 'sighting', id: inserted.id, label: null },
        details: { source: input.source },
      });
      return { sighting: toSighting(row, await currentLkp(tx, input.missionId)), created: true, event };
    }
    const existing = input.id ? await savedSighting(tx, input.id, input) : null;
    if (!existing) throw new Error('Sighting insert returned no row');
    return { sighting: existing, created: false, event: null };
  });
  if (result.created)
    realtime.publish({ type: 'sighting.saved', missionId: input.missionId, sighting: result.sighting });
  if (result.event) realtime.publish({ type: 'timeline.recorded', missionId: input.missionId, event: result.event });
  return { sighting: result.sighting, created: result.created };
}

/**
 * The commander's answer to the LKP suggestion. Accepting adds a new LKP point and keeps the old ones as history;
 * rejecting changes nothing but the sighting. Only an undecided sighting later than the current LKP can be decided.
 */
export async function decideLkp(
  deps: ServiceDeps,
  input: { missionId: string; sightingId: string; decision: LkpDecision; userId: string },
): Promise<LkpDecisionResult> {
  const { db, realtime } = deps;
  const result = await db.transaction(async (tx) => {
    await lockLkp(tx, input.missionId);
    const found = await findSighting(tx, input.missionId, input.sightingId);
    const current = await currentLkp(tx, input.missionId);
    if (!isLkpCandidate(found, current?.observedAt ?? null)) {
      throw new AppError(
        409,
        'SIGHTING_NOT_LKP_CANDIDATE',
        'The sighting was already decided or is not later than the current LKP',
        { lkpDecision: found.lkpDecision },
      );
    }
    await tx
      .update(sightings)
      // The sighting that becomes the LKP is no clue any more: the new LKP carries the whole map.
      .set({
        lkpDecision: input.decision,
        decidedAt: new Date(),
        ...(input.decision === 'accepted' ? { heatmapIncluded: false } : {}),
      })
      .where(eq(sightings.id, found.id));
    let lkpPointId: string | null = null;
    if (input.decision === 'accepted') {
      const [point] = await tx
        .insert(lkpPoints)
        .values({
          missionId: input.missionId,
          position: PointGeometry.parse(JSON.parse(found.position)),
          observedAt: found.observedAt,
          sightingId: found.id,
          setBy: input.userId,
          createdAt: lockedAt,
        })
        .returning({ id: lkpPoints.id });
      lkpPointId = point?.id ?? null;
    }
    const lkp = await currentLkp(tx, input.missionId);
    if (!lkp) throw new Error('The mission has no LKP');
    const updated = await findSighting(tx, input.missionId, found.id);
    const event: TimelineEvent | null =
      input.decision === 'accepted' && lkpPointId
        ? await recordEvent(tx, {
            missionId: input.missionId,
            actor: { role: 'commander', userId: input.userId },
            type: 'lkp.changed',
            subject: { kind: 'lkp', id: lkpPointId, label: null },
            details: {
              observedAt: found.observedAt.toISOString(),
              previousObservedAt: current?.observedAt.toISOString() ?? null,
            },
          })
        : null;
    return { sighting: toSighting(updated, lkp), lkp: toLkp(lkp), event };
  });
  realtime.publish({ type: 'sighting.saved', missionId: input.missionId, sighting: result.sighting });
  if (input.decision === 'accepted') {
    realtime.publish({ type: 'lkp.changed', missionId: input.missionId, lkp: result.lkp });
    // A new LKP moves the heat map: the terrain around it is loaded if it is not there yet (#855).
    await requestTerrainForMission(deps, input.missionId);
    await requestProbability(deps, input.missionId);
  }
  if (result.event) realtime.publish({ type: 'timeline.recorded', missionId: input.missionId, event: result.event });
  return { sighting: result.sighting, lkp: result.lkp };
}
