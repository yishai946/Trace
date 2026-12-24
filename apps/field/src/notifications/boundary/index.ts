import type { MissionPolygon, OwnParticipation } from '@trace/schemas';
import { boundaryNews } from '../../alerts/fromEvent';
import { useNotificationCenter, type OwnBoundary } from '../center';

const boundaryOf = (polygon: MissionPolygon): OwnBoundary => ({
  polygonId: polygon.id,
  geometry: JSON.stringify(polygon.geometry),
});

/**
 * Keeps the boundary of the searcher's own polygon, and adds its notification when it is not the one the phone knew:
 * a change made while the phone was away is not replayed (UC-C06, UC-C09). `announced` when a live event already
 * added it. A move to another polygon has its own notification, so it only remembers the new boundary.
 */
export function followOwnBoundary(polygon: MissionPolygon, now: string, announced = false): void {
  const { boundary: known, setBoundary, add } = useNotificationCenter.getState();
  const next = boundaryOf(polygon);
  if (known?.polygonId === next.polygonId && known.geometry === next.geometry) return;
  if (!announced && known?.polygonId === next.polygonId) {
    const { id, ...news } = boundaryNews(polygon);
    add({ ...news, id: `${id}@${now}`, occurredAt: now });
  }
  setBoundary(next);
}

/**
 * Drops the remembered boundary once the searcher is no longer in that polygon: coming back to it later is an
 * assignment, not a change of their boundary.
 */
export function forgetOtherBoundary(polygonId: string | null): void {
  const { boundary, setBoundary } = useNotificationCenter.getState();
  if (boundary && boundary.polygonId !== polygonId) setBoundary(null);
}

/** The own polygon among those just read, if the searcher is assigned to one. */
export function followBoundaryAfterJoin(
  polygons: MissionPolygon[],
  own: Pick<OwnParticipation, 'status' | 'polygonId'>,
  now: string,
): void {
  const polygonId = own.status === 'assigned' ? own.polygonId : null;
  forgetOtherBoundary(polygonId);
  const polygon = polygons.find((p) => p.id === polygonId);
  if (polygon) followOwnBoundary(polygon, now);
}
