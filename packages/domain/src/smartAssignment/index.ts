import { LOW_BATTERY_PERCENT } from '../lowBattery';
import { placeGroup } from './match';
import { fitOf, isHardGround, teamSizeOf, tierOf } from './places';
import type {
  AssignmentPlan,
  ExcludedReason,
  PlanArea,
  PlanGap,
  PlanLine,
  PlanSearcher,
  PlanWarning,
  UnassignedReason,
} from './types';
import { STALE_POSITION_MS } from './weights';

export * from './types';
export * from './weights';
export { teamSizeOf } from './places';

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
  if (searcher.movePending) return 'pending';
  if (searcher.taskStatus === 'paused') return 'paused';
  return searcher.offline && searcher.areaId ? 'offline' : null;
}

function warningsOf(searcher: PlanSearcher, now: Date): PlanWarning[] {
  const warnings: PlanWarning[] = [];
  if (!searcher.distances) warnings.push('no_location');
  else if (!searcher.positionAt || now.getTime() - searcher.positionAt.getTime() > STALE_POSITION_MS) {
    warnings.push('stale_location');
  }
  if (searcher.battery !== null && searcher.battery < LOW_BATTERY_PERCENT) warnings.push('low_battery');
  if (searcher.taskStatus === 'searching') warnings.push('searching');
  return warnings;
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

function unassignedReason(
  searcher: PlanSearcher,
  areas: readonly PlanArea[],
  barred: ReadonlySet<string>,
): UnassignedReason {
  // Their area is not open any more (completed): the plan has nothing to send them to, and they stay in it.
  if (searcher.areaId) return 'keeps_area';
  if (areas.length === 0) return 'no_areas';
  const open = areas.filter((area) => teamSizeOf(area) > area.others.count);
  return open.some((area) => barred.has(`${searcher.id}:${area.id}`)) ? 'steep_alone' : 'all_manned';
}

/** The selected searchers who are left out still hold their place in the area they are assigned to. */
function withHeld(areas: readonly PlanArea[], held: readonly PlanSearcher[]): PlanArea[] {
  return areas.map((area) => {
    const here = held.filter((searcher) => searcher.areaId === area.id && !searcher.ended);
    const firstAiders = here.filter((searcher) => searcher.profile?.skills.includes('first_aid')).length;
    return {
      ...area,
      others: { count: area.others.count + here.length, firstAiders: area.others.firstAiders + firstAiders },
    };
  });
}

/** Says so where someone is still alone on hard ground, as they already were before the plan. */
function markAlone(lines: PlanLine[], areas: readonly PlanArea[]): PlanLine[] {
  return lines.map((line) => {
    const area = areas.find((candidate) => candidate.id === line.areaId);
    const company = (area?.others.count ?? 0) + lines.filter((other) => other.areaId === line.areaId).length;
    if (!area || company > 1 || !isHardGround(area)) return line;
    return { ...line, warnings: [...line.warnings, 'alone_on_steep' as const] };
  });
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

function gapsOf(areas: readonly PlanArea[]): PlanGap[] {
  const gaps: PlanGap[] = [];
  if (areas.some((area) => !area.traits.slope && !area.traits.landCover)) gaps.push('terrain');
  if (areas.some((area) => area.probability === null)) gaps.push('probability');
  return gaps;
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
  const open = withHeld(
    [...areas].sort((a, b) => a.id.localeCompare(b.id)),
    ordered.filter((searcher) => excludedReason(searcher)),
  );
  const placement = placeGroup(people, open);
  const lines: PlanLine[] = [];
  const unassigned: AssignmentPlan['unassigned'] = [];
  for (const [index, searcher] of people.entries()) {
    const area = placement.areas[index];
    if (area) lines.push(lineOf(searcher, area, open, now));
    else unassigned.push({ searcherId: searcher.id, reason: unassignedReason(searcher, open, placement.barred) });
  }
  return { lines: markAlone(lines, open), unassigned, excluded, short: shortOf(open, lines), missing: gapsOf(open) };
}
