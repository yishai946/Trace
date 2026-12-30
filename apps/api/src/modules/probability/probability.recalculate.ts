import { cellKey } from '@trace/geo';
import type { ProbabilityRecalculation } from '@trace/schemas';
import { eq } from 'drizzle-orm';
import type { Db } from '../../db';
import { probabilityCells } from '../../db/schema';
import { missionEnded } from '../../errors';
import type { ServiceDeps } from '../serviceDeps';
import type { ComputedProbability } from './probability.compute';
import { inputsKeyOf, onlyTimePassed, readInputs } from './probability.inputs';
import { latestMap } from './probability.read';
import { refreshProbability, type RefreshOutcome } from './probability.service';
import type { CurrentProbabilities } from './probability.update';

/**
 * The most probability that may sit elsewhere on a map called the same. The time limit widens by the second, so two
 * calculations a while apart never match to the last digit; half a percent of the whole does not show on the map.
 */
const SAME = 0.005;

/** Whether the latest map already holds this result, for inputs that still stand. */
async function isStored(db: Db, missionId: string, computed: ComputedProbability, current: CurrentProbabilities) {
  const [map, inputs] = await Promise.all([latestMap(db, missionId, 'ready'), readInputs(db, missionId)]);
  const failed = await latestMap(db, missionId, 'failed');
  // After a failure a new version is what clears "not up to date".
  if (!map || !inputs || (failed && failed.version > map.version)) return false;
  if (map.inputsKey !== inputsKeyOf(inputs) && !(await onlyTimePassed(db, missionId, map))) return false;
  if ((map.terrain === 'ready') !== !!computed.terrain) return false;
  const rows = await db.select().from(probabilityCells).where(eq(probabilityCells.mapId, map.id));
  const stored = new Map(rows.map((row) => [cellKey(row), row.pCurrent]));
  if (rows.length !== computed.cells.length) return false;
  let moved = Math.abs(map.rowCurrent - current.rowCurrent);
  for (const [index, { cell }] of computed.cells.entries()) {
    const p = stored.get(cellKey(cell));
    if (p === undefined) return false;
    moved += Math.abs(p - (current.probabilities[index] ?? 0));
  }
  return moved <= SAME;
}

const OUTCOMES: Record<RefreshOutcome, ProbabilityRecalculation['outcome']> = {
  saved: 'updated',
  updated: 'updated',
  // The inputs changed while calculating: the calculation that change queued brings the new map.
  stale: 'updated',
  unchanged: 'unchanged',
  skipped: 'unchanged',
  failed: 'failed',
};

/** The calculations asked for by hand that are running now, one per mission. */
const running = new WeakMap<Db, Map<string, Promise<ProbabilityRecalculation>>>();

async function run(deps: ServiceDeps, missionId: string): Promise<ProbabilityRecalculation> {
  const inputs = await readInputs(deps.db, missionId);
  if (inputs?.ended) throw missionEnded('The mission has ended, so its map stays as it is');
  const outcome = await refreshProbability(deps, missionId, {
    isStored: (computed, current) => isStored(deps.db, missionId, computed, current),
  });
  return { outcome: OUTCOMES[outcome] };
}

/**
 * Calculates the mission's probability map now, at the commander's request. Asking again while it runs, by the same
 * commander or another, waits for that calculation instead of starting one more: the server is small.
 */
export function recalculateProbability(deps: ServiceDeps, missionId: string): Promise<ProbabilityRecalculation> {
  const missions = running.get(deps.db) ?? new Map<string, Promise<ProbabilityRecalculation>>();
  running.set(deps.db, missions);
  const current = missions.get(missionId);
  if (current) return current;
  const started = run(deps, missionId).finally(() => missions.delete(missionId));
  missions.set(missionId, started);
  return started;
}
