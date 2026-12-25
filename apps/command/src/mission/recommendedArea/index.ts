import { areaSquareMeters, ringOrientation, simplifiedPolygon, type LngLatPolygon } from '@trace/geo';
import type { ProbabilityMap } from '@trace/schemas';
import { containmentRings } from '../probabilityOverlay';
import { polygonPriorities } from '../polygonPriority';

/** One piece of the recommended area, as a search area waiting to be saved. */
export interface RecommendedPiece {
  polygon: LngLatPolygon;
  squareKm: number;
  /** The probability the piece holds now. */
  poa: number;
}

/** The levels the map reaches, for the commander to pick from: the Containment lines that exist. */
export function recommendedLevels(map: ProbabilityMap | null | undefined): number[] {
  return (map?.containment ?? []).filter((line) => line.minProbability !== null).map((line) => line.level);
}

/**
 * The area that holds `level` of the probability, as search areas to save: one per piece (a Containment can split in
 * several), the outline of each simplified to as few points as stays valid, the largest piece first. A hole inside a
 * piece is left out: it is a search area, not a ring with a hole. TRACE only proposes; the commander saves (UC-C25).
 */
export function recommendedPieces(map: ProbabilityMap, level: number): RecommendedPiece[] {
  const line = map.containment.find((l) => l.level === level);
  if (!line || line.minProbability === null) return [];
  const tolerance = map.cellSizeMeters / 2;
  return containmentRings(map, line.minProbability)
    .filter((ring) => ringOrientation(ring) > 0)
    .flatMap((ring): RecommendedPiece[] => {
      const polygon = simplifiedPolygon(ring, tolerance);
      if (!polygon) return [];
      const poa = polygonPriorities([{ id: 'piece', geometry: polygon }], map).get('piece')?.current ?? 0;
      return [{ polygon, squareKm: areaSquareMeters(polygon) / 1_000_000, poa }];
    })
    .sort((a, b) => b.squareKm - a.squareKm);
}
