import { isActiveInPolygon, polygonDisplayStatus } from '@trace/domain';
import type { MissionPolygon, Participant, PolygonStatus } from '@trace/schemas';

export interface PolygonRosterRow {
  polygon: MissionPolygon;
  /** The display status: the stored one can lag behind the assignment. */
  status: PolygonStatus;
  /** Percent of the area covered, or null when not yet calculated. */
  coverage: number | null;
  /** Assigned searchers whose task is under way now. */
  searching: Participant[];
  /** Everyone assigned to the polygon, in any task status. */
  assigned: Participant[];
  /** Assigned searchers whose search task is still open: marking the polygon Completed ends their tasks. */
  openTasks: number;
}

/** A search task that has not finished: marking its polygon Completed ends it. */
export const hasOpenTask = (p: Participant) => p.taskStatus !== null && p.taskStatus !== 'finished';

export const STATUS_ORDER: Record<PolygonStatus, number> = { active: 0, unassigned: 1, completed: 2 };

/** One row per polygon for the search areas page: Active first, then unassigned, then Completed, each by name. */
export function polygonRoster(polygons: MissionPolygon[], participants: Participant[]): PolygonRosterRow[] {
  return polygons
    .map((polygon) => {
      const assigned = participants.filter((p) => isActiveInPolygon(p, polygon.id));
      return {
        polygon,
        status: polygonDisplayStatus(polygon.status, assigned.length),
        coverage: polygon.coverage,
        searching: assigned.filter((p) => p.taskStatus === 'searching'),
        assigned,
        openTasks: assigned.filter(hasOpenTask).length,
      };
    })
    .sort(
      (a, b) =>
        STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
        a.polygon.name.localeCompare(b.polygon.name, 'he', { numeric: true }),
    );
}
