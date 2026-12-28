import { areaSquareMeters, cellKey, hexRegionPolygons, type LngLatPolygon } from '@trace/geo';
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

/** The level just inside `level` (the next lower one the map reaches), or null for the innermost. */
function levelBelow(map: ProbabilityMap, level: number) {
  const lower = map.containment.filter((l) => l.level < level && l.minProbability !== null);
  return lower.sort((a, b) => b.level - a.level)[0] ?? null;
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
  return hexRegionPolygons(map.origin, cells, map.cellSizeMeters)
    .map((polygon): RecommendedPiece => {
      const poa = polygonPriorities([{ id: 'piece', geometry: polygon }], map).get('piece')?.current ?? 0;
      return { polygon, squareKm: areaSquareMeters(polygon) / 1_000_000, poa };
    })
    .sort((a, b) => b.squareKm - a.squareKm);
}
