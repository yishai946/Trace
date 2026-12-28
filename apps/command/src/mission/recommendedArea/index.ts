import {
  areaSquareMeters,
  cellKey,
  distanceOutsideMeters,
  hexRegionRings,
  isInsidePolygon,
  ringOrientation,
  simplifiedPolygon,
  smoothHexRegion,
  type LngLat,
  type LngLatPolygon,
} from '@trace/geo';
import type { ProbabilityMap } from '@trace/schemas';
import { containmentRegion } from '../probabilityOverlay';
import { polygonPriorities } from '../polygonPriority';

/** One piece of the recommended area, as a search area waiting to be saved. */
export interface RecommendedPiece {
  polygon: LngLatPolygon;
  squareKm: number;
  /** The probability the piece holds now. */
  poa: number;
}

/** The levels the map reaches, for the commander to pick from: the probability levels that exist. */
export function recommendedLevels(map: ProbabilityMap | null | undefined): number[] {
  return (map?.containment ?? []).filter((line) => line.minProbability !== null).map((line) => line.level);
}

/** How far (meters) a point may lie outside the simplified area and still count as inside: rounding, not a cut. */
const SLACK_METERS = 0.5;

/** The level just inside `level` (the next lower one the map reaches), or null for the innermost. */
function levelBelow(map: ProbabilityMap, level: number) {
  const lower = map.containment.filter((l) => l.level < level && l.minProbability !== null);
  return lower.sort((a, b) => b.level - a.level)[0] ?? null;
}

/** Whether `hole` lies in `outer`: its first edge's midpoint is in the outer ring, which no hole edge shares. */
function holeIn(hole: readonly LngLat[], outer: readonly LngLat[]): boolean {
  const [a, b] = [hole[0], hole[1]];
  if (!a || !b) return false;
  return isInsidePolygon([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], { type: 'Polygon', coordinates: [[...outer]] });
}

/**
 * Whether the area still holds every corner of the exact outline: a simplified outline may move by its tolerance, and
 * where that would cut off part of the level the commander sees on the map, the finer one is used.
 */
function holdsOutline(rings: readonly (readonly LngLat[])[]) {
  return (polygon: LngLatPolygon) =>
    rings.every((ring) =>
      ring.every((point) => isInsidePolygon(point, polygon) || distanceOutsideMeters(point, polygon) <= SLACK_METERS),
    );
}

/**
 * The area of `level` as search areas to save, one per piece (a level can split in several), the largest first. By
 * default only the ring between the level below and this one is taken, a polygon with a hole where the inner level
 * lies; `includeInner` takes everything inside. The outline is simplified only as far as it still holds every cell of
 * what the map shows. TRACE only proposes; the commander saves (UC-C25).
 */
export function recommendedPieces(map: ProbabilityMap, level: number, includeInner = false): RecommendedPiece[] {
  const line = map.containment.find((l) => l.level === level);
  if (!line || line.minProbability === null) return [];
  const below = includeInner ? null : levelBelow(map, level);
  const inner = new Set(
    (below?.minProbability == null ? [] : containmentRegion(map, below.minProbability)).map(cellKey),
  );
  const cells = containmentRegion(map, line.minProbability).filter((cell) => !inner.has(cellKey(cell)));
  const rings = hexRegionRings(
    map.origin,
    smoothHexRegion(cells, { fillNeighbors: 7, minPiece: 1 }),
    map.cellSizeMeters,
  );
  const holes = rings.filter((ring) => ringOrientation(ring) < 0);
  const tolerance = map.cellSizeMeters / 2;
  return rings
    .filter((ring) => ringOrientation(ring) > 0)
    .flatMap((outer): RecommendedPiece[] => {
      const own = holes.filter((hole) => holeIn(hole, outer));
      const polygon = simplifiedPolygon(outer, tolerance, { holes: own, accept: holdsOutline([outer, ...own]) });
      if (!polygon) return [];
      const poa = polygonPriorities([{ id: 'piece', geometry: polygon }], map).get('piece')?.current ?? 0;
      return [{ polygon, squareKm: areaSquareMeters(polygon) / 1_000_000, poa }];
    })
    .sort((a, b) => b.squareKm - a.squareKm);
}
