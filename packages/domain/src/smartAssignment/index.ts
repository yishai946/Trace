import { LOW_BATTERY_PERCENT } from '../lowBattery';
import { bestMatching } from './matching';
import { fitOf, isExperienced, isHardGround, placesOf, placeValue, teamSizeOf, tierOf, type Place } from './places';
import type {
  AssignmentPlan,
  ExcludedReason,
  PlanArea,
  PlanLine,
  PlanSearcher,
  PlanWarning,
  UnassignedReason,
} from './types';

export * from './types';
export * from './weights';
export { teamSizeOf } from './places';

/** An older position than this is said to be old. Our estimate. */
export const STALE_POSITION_MS = 10 * 60 * 1000;

export interface PlanInput {
  searchers: readonly PlanSearcher[];
  /** The areas open for assignment: not completed. */
  areas: readonly PlanArea[];
  now: Date;
}

/** An SOS comes first; a searcher offline mid-assignment would not learn of a move (decision 86). */
function excludedReason(searcher: PlanSearcher): ExcludedReason | null {
  if (searcher.activeSos) return 'sos';
  if (searcher.ended) return 'ended';
  if (searcher.taskStatus === 'paused') return 'paused';
  return searcher.offline && searcher.areaId ? 'offline' : null;
}

function warningsOf(searcher: PlanSearcher, now: Date): PlanWarning[] {
  const warnings: PlanWarning[] = [];
  if (!searcher.distances) warnings.push('no_location');
  else if (searcher.positionAt && now.getTime() - searcher.positionAt.getTime() > STALE_POSITION_MS) {
    warnings.push('stale_location');
  }
  if (searcher.battery !== null && searcher.battery < LOW_BATTERY_PERCENT) warnings.push('low_battery');
  if (searcher.taskStatus === 'searching') warnings.push('searching');
  return warnings;
}

/** The place each searcher gets, or undefined. `barred` holds the searcher and area pairs safety ruled out. */
function match(people: readonly PlanSearcher[], areas: readonly PlanArea[], barred: ReadonlySet<string>) {
  const places = placesOf(areas);
  const chosen = bestMatching(
    people.map((searcher) =>
      places.map((place) =>
        barred.has(`${searcher.id}:${place.area.id}`) ? null : placeValue(searcher, place, areas),
      ),
    ),
  );
  return people.map((_, index): Place | undefined => places[chosen[index] ?? -1]);
}

/** A newly sent searcher who would be alone on hard ground without the experience for it. */
function findAlone(
  people: readonly PlanSearcher[],
  chosen: readonly (Place | undefined)[],
): { searcher: PlanSearcher; area: PlanArea } | null {
  for (const [index, searcher] of people.entries()) {
    const area = chosen[index]?.area;
    if (!area || area.id === searcher.areaId || isExperienced(searcher) || !isHardGround(area)) continue;
    const company = chosen.filter((place) => place?.area.id === area.id).length + area.others.count;
    if (company < 2) return { searcher, area };
  }
  return null;
}

/** The matching, redone without every pair that would leave an inexperienced searcher alone on hard ground. */
function safeMatch(people: readonly PlanSearcher[], areas: readonly PlanArea[]) {
  const barred = new Set<string>();
  for (;;) {
    const chosen = match(people, areas, barred);
    const alone = findAlone(people, chosen);
    if (!alone) return { chosen, barred };
    barred.add(`${alone.searcher.id}:${alone.area.id}`);
  }
}

function lineOf(searcher: PlanSearcher, area: PlanArea, areas: readonly PlanArea[], now: Date): PlanLine {
  const kind = searcher.areaId === area.id ? 'stay' : searcher.areaId ? 'move' : 'assign';
  return {
    searcherId: searcher.id,
    areaId: area.id,
    kind,
    distanceMeters: searcher.distances?.get(area.id) ?? null,
    fit: fitOf(searcher, area, areas),
    priority: tierOf(area, areas),
    warnings: warningsOf(searcher, now),
  };
}

function unassignedReason(searcher: PlanSearcher, areas: readonly PlanArea[], barred: ReadonlySet<string>) {
  const open = areas.filter((area) => teamSizeOf(area) > area.others.count);
  if (areas.length === 0) return 'no_areas' satisfies UnassignedReason;
  return open.some((area) => barred.has(`${searcher.id}:${area.id}`)) ? 'steep_alone' : 'all_manned';
}

/** The areas the lines leave short of people, the most probable first. */
function shortOf(areas: readonly PlanArea[], lines: readonly PlanLine[]) {
  return [...areas]
    .sort((a, b) => (b.probability ?? 0) - (a.probability ?? 0))
    .flatMap((area) => {
      const missing = teamSizeOf(area) - area.others.count - lines.filter((line) => line.areaId === area.id).length;
      return missing > 0 ? [{ areaId: area.id, missing }] : [];
    });
}

/**
 * Who of the selected searchers should go to which area (UC-C32): the whole group at once, by the probability of the
 * areas and the people each needs, the fit of the profiles (`searcherFit`) and the distance. A proposal only: the
 * commander changes it and approves it. A searcher already in an area that no place is found for stays there.
 */
export function smartAssignment({ searchers, areas, now }: PlanInput): AssignmentPlan {
  const ordered = [...searchers].sort((a, b) => a.callsign - b.callsign || a.id.localeCompare(b.id));
  const excluded = ordered.flatMap((searcher) => {
    const reason = excludedReason(searcher);
    return reason ? [{ searcherId: searcher.id, reason }] : [];
  });
  const people = ordered.filter((searcher) => !excludedReason(searcher));
  const { chosen, barred } = safeMatch(people, areas);
  const lines: PlanLine[] = [];
  const unassigned: AssignmentPlan['unassigned'] = [];
  for (const [index, searcher] of people.entries()) {
    const area = chosen[index]?.area ?? areas.find((candidate) => candidate.id === searcher.areaId);
    if (area) lines.push(lineOf(searcher, area, areas, now));
    else unassigned.push({ searcherId: searcher.id, reason: unassignedReason(searcher, areas, barred) });
  }
  return { lines, unassigned, excluded, short: shortOf(areas, lines) };
}
