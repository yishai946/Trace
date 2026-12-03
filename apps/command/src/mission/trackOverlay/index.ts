import { coverageArea, type CoverageRoute } from '@trace/geo';
import type { MapCoverage, MapTrack } from '@trace/map';
import type { MissionPolygon, Participant, TrackPoint } from '@trace/schemas';

interface TrackOverlayInput {
  polygons: MissionPolygon[];
  participants: Participant[];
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

/**
 * What the map draws from the searchers' routes (UC-C10, UC-S02): each route in the status color of the polygon the
 * searcher is assigned to, and the ground searched so far in every polygon that has a counted route. A point carries
 * no polygon, so a route counts for the polygon its searcher is assigned to now; the cut to the polygon keeps it honest.
 */
export function trackOverlay({ polygons, participants, points }: TrackOverlayInput) {
  const tracks: MapTrack[] = [];
  const coverage: MapCoverage[] = [];
  for (const polygon of polygons) {
    const routes: CoverageRoute[] = [];
    for (const p of participants) {
      const own = points.get(p.id);
      if (p.polygonId !== polygon.id || !own || own.length === 0) continue;
      tracks.push({ unitId: p.id, status: polygon.status, positions: own.map((t) => t.position) });
      routes.push(toCoverageRoute(own));
    }
    const geometry = coverageArea(polygon.geometry, routes);
    if (geometry) coverage.push({ polygonId: polygon.id, status: polygon.status, geometry });
  }
  return { tracks, coverage };
}
