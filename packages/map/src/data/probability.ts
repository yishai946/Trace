import type { Feature, FeatureCollection } from 'geojson';
import type { LngLat } from '@trace/geo';

/** One cell of the probability map (UC-C23): its ring, how hot it is, and what the tooltip says about it. */
export interface MapProbabilityCell {
  ring: LngLat[];
  /** 0 to 1, from the cell's probability relative to the hottest cell; the color follows it without steps. */
  heat: number;
  /** The cell's probability, 0 to 1. */
  p: number;
  /** The terrain weight the cell was shared out by (1 where there was no terrain data). */
  weight: number;
  /** In the 20% the map reaches past the book's 95% radius: our own estimate, not the book's. */
  estimate: boolean;
  /** The cell's coordinates on the probability grid, to find it again from a click. */
  q: number;
  r: number;
  /** The area this cell belongs to (`MapPatch.id`): the connected cells between the same two Containment lines. */
  patch: number;
}

/** A Containment line: the outline of the smallest area that holds `level` of the probability. */
export interface MapContainment {
  level: number;
  rings: LngLat[][];
}

/** An area of the probability map between two Containment lines, connected: what the area check marks and totals. */
export interface MapPatch {
  id: number;
  /** The probability the whole area holds, 0 to 1. */
  p: number;
  areaSquareMeters: number;
  /** Its outline, the outer ring and the holes. */
  rings: LngLat[][];
}

/** The probability map over the mission: where to search first, as a relative priority. */
export interface MapProbability {
  cells: MapProbabilityCell[];
  containment: MapContainment[];
  patches: MapPatch[];
}

/** The cells of the probability map as polygons carrying what the layer paints and the tooltip reads. */
export function probabilityCellFeatures(probability: MapProbability | null | undefined): FeatureCollection {
  const patches = new Map((probability?.patches ?? []).map((patch) => [patch.id, patch]));
  return {
    type: 'FeatureCollection',
    features: (probability?.cells ?? []).map((cell): Feature => {
      const patch = patches.get(cell.patch);
      return {
        type: 'Feature',
        geometry: { type: 'Polygon', coordinates: [cell.ring] },
        properties: {
          heat: cell.heat,
          p: cell.p,
          weight: cell.weight,
          estimate: cell.estimate,
          q: cell.q,
          r: cell.r,
          patch: cell.patch,
          patchP: patch?.p ?? 0,
          patchArea: patch?.areaSquareMeters ?? 0,
        },
      };
    }),
  };
}

/** The Containment lines, one feature per level, each with the label drawn along it. */
export function containmentFeatures(probability: MapProbability | null | undefined): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: (probability?.containment ?? [])
      .filter((line) => line.rings.length > 0)
      .map((line): Feature => ({
        type: 'Feature',
        geometry: { type: 'MultiLineString', coordinates: line.rings },
        properties: { level: line.level, label: `${Math.round(line.level * 100)}%` },
      })),
  };
}

/** The outline of each area, to mark the one under the pointer. */
export function patchFeatures(probability: MapProbability | null | undefined): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: (probability?.patches ?? []).map((patch): Feature => ({
      type: 'Feature',
      geometry: { type: 'MultiLineString', coordinates: patch.rings },
      properties: { patch: patch.id },
    })),
  };
}

/** The area waiting to be saved, as one polygon: its outer ring, then the rings of its holes. */
export function draftAreaFeatures(rings: LngLat[][] | null | undefined): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: rings ? [{ type: 'Feature', geometry: { type: 'Polygon', coordinates: rings }, properties: {} }] : [],
  };
}
