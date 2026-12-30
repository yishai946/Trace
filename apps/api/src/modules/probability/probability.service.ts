import { ProbabilityBasis, type TimelineEvent } from '@trace/schemas';
import { featureWeightsOf } from './probability.terrain';
import { recordEvent } from '../timeline/timeline.service';
import { changeReasons } from './probability.reasons';
import { and, desc, eq, max, inArray, ne } from 'drizzle-orm';
import type { Db, Tx } from '../../db';
import { missions, probabilityCells, probabilityMaps } from '../../db/schema';
import type { ServiceDeps } from '../serviceDeps';
import { computeProbability, containmentOf, type ComputedProbability } from './probability.compute';
import {
  CELLS_PER_INSERT,
  currentProbabilities,
  updateForSearch,
  type CurrentProbabilities,
} from './probability.update';
import { basisOf, PARAMETERS_VERSION } from './probability.basis';
import { inputsKeyOf, missingOf, onlyTimePassed, readInputs, type ProbabilityInputs } from './probability.inputs';

export type RefreshOutcome = 'saved' | 'updated' | 'skipped' | 'stale' | 'failed' | 'unchanged';

export interface RefreshOptions {
  /** Calculates even when no input changed. */
  force?: boolean;
  /**
   * Set for a calculation asked for by hand: answers whether the result is the map already stored, which then gets no
   * new version. A different result is saved even when its inputs are the ones of the latest map.
   */
  isStored?: (computed: ComputedProbability, current: CurrentProbabilities) => Promise<boolean>;
}

interface Calculation {
  missionId: string;
  inputs: ProbabilityInputs;
  computed: ComputedProbability;
  /** The cells after the coverage searched so far: what an old search does to a new map (UC-S06). */
  current: CurrentProbabilities;
  computeMs: number;
  /**
   * The version the caller saw its result differ from: saved over that one even with the same inputs, but not over a
   * newer one. Null for the calculations the server starts itself.
   */
  replaces: number | null;
}

interface Saved {
  version: number;
  createdAt: Date;
  /** The Timeline event of a version that changed something since the one before (#599). */
  event: TimelineEvent | null;
}

/** What was calculated from: the inputs of the latest ready map, or null before the first one. */
async function lastReady(db: Db | Tx, missionId: string) {
  const [map] = await db
    .select({
      key: probabilityMaps.inputsKey,
      basis: probabilityMaps.basis,
      createdAt: probabilityMaps.createdAt,
      version: probabilityMaps.version,
    })
    .from(probabilityMaps)
    .where(and(eq(probabilityMaps.missionId, missionId), eq(probabilityMaps.status, 'ready')))
    .orderBy(desc(probabilityMaps.version))
    .limit(1);
  return map ?? null;
}

/** An active mission with what a map cannot be made without. */
function canCalculate(
  inputs: ProbabilityInputs,
): inputs is ProbabilityInputs & { lkp: NonNullable<ProbabilityInputs['lkp']>; categoryId: string } {
  return !inputs.ended && missingOf(inputs).length === 0 && !!inputs.lkp && !!inputs.categoryId;
}

/** Whether the latest map still stands: the same inputs, or only time has passed on a map the limit no longer cuts. */
async function stillStands(db: Db, missionId: string, inputs: ProbabilityInputs): Promise<boolean> {
  const map = await lastReady(db, missionId);
  if (!map) return false;
  if (map.key === inputsKeyOf(inputs)) return true;
  if (ProbabilityBasis.safeParse(map.basis).data?.timeLimit?.active === true) return false;
  return onlyTimePassed(db, missionId, { inputsKey: map.key, createdAt: map.createdAt });
}

/**
 * The periodic checks and the job queue can calculate the same inputs at once: the first one saves it. A map made
 * with older parameters does not count, since that one is calculated again on purpose.
 */
async function lastVersion(db: Db, missionId: string): Promise<number | null> {
  return (await lastReady(db, missionId))?.version ?? null;
}

async function savedMeanwhile(tx: Tx, missionId: string, key: string, over: number | null = null): Promise<boolean> {
  const map = await lastReady(tx, missionId);
  if (over !== null && map?.version === over) return false;
  return map?.key === key && ProbabilityBasis.safeParse(map.basis).data?.parametersVersion === PARAMETERS_VERSION;
}

/** Nothing reads the cells of an earlier version, and each version holds thousands of them: the disk is small. */
async function dropEarlierCells(tx: Tx, missionId: string, latestId: string): Promise<void> {
  const earlier = tx
    .select({ id: probabilityMaps.id })
    .from(probabilityMaps)
    .where(and(eq(probabilityMaps.missionId, missionId), ne(probabilityMaps.id, latestId)));
  await tx.delete(probabilityCells).where(inArray(probabilityCells.mapId, earlier));
}

/** Records a new version on the Timeline with what changed, unless it is the first one (#599). */
async function recordVersion(tx: Tx, missionId: string, version: number, basis: ProbabilityBasis) {
  const previous = await lastReady(tx, missionId);
  const reasons = changeReasons(previous?.basis ? ProbabilityBasis.parse(previous.basis) : null, basis);
  if (reasons.length === 0) return null;
  const [mission] = await tx.select({ name: missions.name }).from(missions).where(eq(missions.id, missionId));
  return recordEvent(tx, {
    missionId,
    actor: 'system',
    type: 'probability.version_created',
    subject: { kind: 'mission', id: missionId, label: mission?.name ?? null },
    details: { version, reasons },
  });
}

async function save(db: Db, calculation: Calculation): Promise<Saved | null> {
  const { missionId, inputs, computed, current, computeMs } = calculation;
  const lkp = inputs.lkp;
  if (!lkp || !inputs.categoryId) return null;
  const key = inputsKeyOf(inputs);
  return db.transaction(async (tx) => {
    // The mission row serializes the calculations of one mission, so two never take the same version.
    await tx.select({ id: missions.id }).from(missions).where(eq(missions.id, missionId)).for('update');
    const now = await readInputs(tx, missionId);
    if (!now || now.ended || inputsKeyOf(now) !== key) return null; // changed while calculating: the newer job decides
    if (await savedMeanwhile(tx, missionId, key, calculation.replaces)) return null;
    const [latest] = await tx
      .select({ version: max(probabilityMaps.version) })
      .from(probabilityMaps)
      .where(eq(probabilityMaps.missionId, missionId));
    const basis = basisOf(inputs, computed);
    const event = await recordVersion(tx, missionId, (latest?.version ?? 0) + 1, basis);
    const [map] = await tx
      .insert(probabilityMaps)
      .values({
        missionId,
        version: (latest?.version ?? 0) + 1,
        status: 'ready',
        inputsKey: key,
        originLng: lkp.position[0],
        originLat: lkp.position[1],
        cellSizeMeters: computed.cellSizeMeters,
        radius95Meters: computed.radius95Meters,
        rangeRadiusMeters: computed.rangeRadiusMeters,
        rowProbability: computed.rowProbability,
        rowCurrent: current.rowCurrent,
        terrain: computed.terrain ? 'ready' : 'missing',
        containment: containmentOf(computed.cells.map((cell, index) => ({ p: current.probabilities[index] ?? 0 }))),
        basis,
        computeMs,
      })
      .returning({ id: probabilityMaps.id, version: probabilityMaps.version, createdAt: probabilityMaps.createdAt });
    if (!map) throw new Error('The probability map insert returned no row');
    await dropEarlierCells(tx, missionId, map.id);
    const rows = computed.cells.map(({ cell, p, weight }, index) => ({
      mapId: map.id,
      q: cell.q,
      r: cell.r,
      pInitial: p,
      pCurrent: current.probabilities[index] ?? p,
      weight,
    }));
    for (let at = 0; at < rows.length; at += CELLS_PER_INSERT) {
      await tx.insert(probabilityCells).values(rows.slice(at, at + CELLS_PER_INSERT));
    }
    return { version: map.version, createdAt: map.createdAt, event };
  });
}

/** Records a failed attempt, unless the inputs changed meanwhile: a stale failure must not hide a newer map. */
export async function recordFailure(
  db: Db,
  missionId: string,
  inputs: ProbabilityInputs,
  error: unknown,
): Promise<void> {
  const lkp = inputs.lkp;
  if (!lkp) return;
  await db.transaction(async (tx) => {
    await tx.select({ id: missions.id }).from(missions).where(eq(missions.id, missionId)).for('update');
    const now = await readInputs(tx, missionId);
    if (!now || now.ended || inputsKeyOf(now) !== inputsKeyOf(inputs)) return;
    // Another calculation of these inputs succeeded: a failed version on top of it would only mislead.
    if (await savedMeanwhile(tx, missionId, inputsKeyOf(inputs))) return;
    const [latest] = await tx
      .select({ version: max(probabilityMaps.version) })
      .from(probabilityMaps)
      .where(eq(probabilityMaps.missionId, missionId));
    await tx.insert(probabilityMaps).values({
      missionId,
      version: (latest?.version ?? 0) + 1,
      status: 'failed',
      inputsKey: inputsKeyOf(inputs),
      originLng: lkp.position[0],
      originLat: lkp.position[1],
      error: error instanceof Error ? error.message : String(error),
    });
  });
}

/** The coverage searched since the map was made lowers the cells it went through, and the commander is told once (UC-S06). */
async function publishCoverageUpdate(deps: ServiceDeps, missionId: string): Promise<RefreshOutcome> {
  const updated = await updateForSearch(deps, missionId);
  if (!updated) return 'skipped'; // nothing that matters changed (mobility, for one)
  deps.realtime.publish({
    type: 'probability.updated',
    missionId,
    version: updated.version,
    createdAt: updated.createdAt.toISOString(),
    updatedAt: updated.updatedAt.toISOString(),
  });
  return 'updated';
}

/**
 * Calculates and stores a new version of the mission's probability map (UC-S05) and tells the commander. Does nothing
 * for an ended mission (its last map stays, read-only, decision 53) or while the LKP or the category is missing. When
 * the terrain is not loaded the map is made without it, says so, and is made again when the terrain is ready. A
 * failure is recorded and leaves the earlier map as the one shown; an input that changed during the calculation makes
 * the result stale and it is dropped, since the change queued its own calculation. `force` calculates even when no
 * input changed, for a map made with older parameters (`refreshOutdatedMaps`).
 */
export async function refreshProbability(
  deps: ServiceDeps,
  missionId: string,
  { force, isStored }: RefreshOptions = {},
): Promise<RefreshOutcome> {
  const { db, realtime, log } = deps;
  const inputs = await readInputs(db, missionId);
  if (!inputs || !canCalculate(inputs)) return 'skipped';
  // Only the search moved.
  if (!force && !isStored && (await stillStands(db, missionId, inputs))) return publishCoverageUpdate(deps, missionId);
  const started = Date.now();
  const replaces = isStored ? await lastVersion(db, missionId) : null;
  try {
    const terrainReady = inputs.terrainStatus === 'ready';
    const computed = await computeProbability({
      origin: inputs.lkp.position,
      categoryId: inputs.categoryId,
      terrainType: inputs.terrainType,
      heading: inputs.heading,
      reach: inputs.reach,
      clues: inputs.clues,
      terrainOf: terrainReady
        ? (points, radius) => featureWeightsOf(db, inputs.categoryId ?? '', points, radius)
        : undefined,
    });
    if (!computed) {
      log.warn({ missionId }, 'No probability map: the book has no complete distance table for the category');
      return 'skipped'; // reported as missing input when read
    }
    const current = await currentProbabilities(db, missionId, {
      grid: { origin: inputs.lkp.position, size: computed.cellSizeMeters, terrainReady },
      cells: computed.cells,
      rowProbability: computed.rowProbability,
    });
    if (isStored && (await isStored(computed, current))) return 'unchanged';
    const saved = await save(db, {
      missionId,
      inputs,
      computed,
      current,
      computeMs: Date.now() - started,
      replaces,
    });
    const computeMs = Date.now() - started;
    if (!saved) {
      log.info(
        { missionId, computeMs },
        'A probability map was dropped: the inputs changed, or it was saved meanwhile',
      );
      return 'stale';
    }
    log.info({ missionId, version: saved.version, computeMs }, 'A probability map was saved');
    if (saved.event) realtime.publish({ type: 'timeline.recorded', missionId, event: saved.event });
    realtime.publish({
      type: 'probability.updated',
      missionId,
      version: saved.version,
      createdAt: saved.createdAt.toISOString(),
      updatedAt: saved.createdAt.toISOString(),
    });
    return 'saved';
  } catch (error) {
    log.error({ err: error, missionId }, 'The probability map could not be calculated');
    await recordFailure(db, missionId, inputs, error).catch(() => undefined);
    return 'failed';
  }
}
