import { coverageArea, type CoverageRoute } from '@trace/geo';
import type { MapCoverage, MapTrack } from '@trace/map';
import type { AssignmentRecord, MissionPolygon, TrackPoint } from '@trace/schemas';

interface TrackOverlayInput {
  polygons: MissionPolygon[];
  /** The mission's assignments: a point counts for the polygon its searcher was assigned to when it was recorded. */
  assignments: readonly AssignmentRecord[];
  /** Each searcher's stored points by participant id, oldest first. */
  points: ReadonlyMap<string, readonly TrackPoint[]>;
}

const toCoverageRoute = (points: readonly TrackPoint[]): CoverageRoute => ({
  points: points.map((p) => ({
    position: p.position,
    recordedAt: Date.parse(p.recordedAt),
    accuracy: p.accuracy,
    context: p.context,
  })),
});

/** The points recorded during one assignment: from its start, up to (not including) its end (decisions 39 and 72). */
function pointsOf(all: readonly TrackPoint[], assignment: AssignmentRecord): TrackPoint[] {
  const from = Date.parse(assignment.assignedAt);
  const to = assignment.endedAt ? Date.parse(assignment.endedAt) : Infinity;
  return all.filter((p) => {
    const at = Date.parse(p.recordedAt);
    return at >= from && at < to;
  });
}

/**
 * What the map draws from the searchers' routes (UC-C10, UC-S02): each stretch of a route in the status color of the
 * polygon the searcher was assigned to then, and the ground searched so far in every polygon that has a counted
 * route. Like the API's coverage, a point counts only for the assignment it was recorded in.
 */
export function trackOverlay({ polygons, assignments, points }: TrackOverlayInput) {
  const tracks: MapTrack[] = [];
  const coverage: MapCoverage[] = [];
  for (const polygon of polygons) {
    const routes: CoverageRoute[] = [];
    for (const a of assignments) {
      const all = points.get(a.participantId);
      if (a.polygonId !== polygon.id || !all) continue;
      const own = pointsOf(all, a);
      if (own.length === 0) continue;
      tracks.push({ unitId: a.participantId, status: polygon.status, positions: own.map((t) => t.position) });
      routes.push(toCoverageRoute(own));
    }
    const geometry = coverageArea(polygon.geometry, routes);
    if (geometry) coverage.push({ polygonId: polygon.id, status: polygon.status, geometry });
  }
  return { tracks, coverage };
}
