import { distanceOutsideMeters, isInsidePolygon } from '../geometry';
import type { HexCell } from '../hexGrid';
import { hexRegionRings } from '../hexRegion';
import { smoothHexRegion } from '../hexSmooth';
import { ringOrientation, simplifiedPolygon, type LngLatPolygon } from '../simplify';
import type { LngLat } from '../types';

/** How far (meters) a point may lie outside the simplified area and still count as inside: rounding, not a cut. */
const SLACK_METERS = 0.5;

/** Whether `hole` lies in `outer`: its first edge's midpoint is in the outer ring, which no hole edge shares. */
function holeIn(hole: readonly LngLat[], outer: readonly LngLat[]): boolean {
  const [a, b] = [hole[0], hole[1]];
  if (!a || !b) return false;
  return isInsidePolygon([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], { type: 'Polygon', coordinates: [[...outer]] });
}

/**
 * Whether the area still holds every corner of the exact outline: a simplified outline may move by its tolerance, and
 * where that would cut off part of the cells it is drawn around, the finer one is used.
 */
function holdsOutline(rings: readonly (readonly LngLat[])[]) {
  return (polygon: LngLatPolygon) =>
    rings.every((ring) =>
      ring.every((point) => isInsidePolygon(point, polygon) || distanceOutsideMeters(point, polygon) <= SLACK_METERS),
    );
}

/**
 * The outline of a set of cells of one grid, as polygons to save: small holes filled, one polygon for each piece (a
 * region can fall in several) with the holes that lie in it, simplified only as far as it still holds every cell.
 * `size` is the circumradius of the grid's cells, in meters.
 */
export function hexRegionPolygons(origin: LngLat, cells: readonly HexCell[], size: number): LngLatPolygon[] {
  const rings = hexRegionRings(origin, smoothHexRegion(cells, { fillNeighbors: 7, minPiece: 1 }), size);
  const holes = rings.filter((ring) => ringOrientation(ring) < 0);
  return rings
    .filter((ring) => ringOrientation(ring) > 0)
    .flatMap((outer) => {
      const own = holes.filter((hole) => holeIn(hole, outer));
      const polygon = simplifiedPolygon(outer, size / 2, { holes: own, accept: holdsOutline([outer, ...own]) });
      return polygon ? [polygon] : [];
    });
}
