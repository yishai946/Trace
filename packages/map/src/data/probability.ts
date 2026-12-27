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
}

/** A Containment line: the outline of the smallest area that holds `level` of the probability. */
export interface MapContainment {
  level: number;
  rings: LngLat[][];
}

/** The probability map over the mission: where to search first, as a relative priority. */
export interface MapProbability {
  cells: MapProbabilityCell[];
  containment: MapContainment[];
}

/** The cells of the probability map as polygons carrying what the layer paints and the tooltip reads. */
export function probabilityCellFeatures(probability: MapProbability | null | undefined): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: (probability?.cells ?? []).map((cell): Feature => ({
      type: 'Feature',
      geometry: { type: 'Polygon', coordinates: [cell.ring] },
      properties: { heat: cell.heat, p: cell.p, weight: cell.weight, estimate: cell.estimate, q: cell.q, r: cell.r },
    })),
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

/** The area waiting to be saved, as one polygon: its outer ring, then the rings of its holes. */
export function draftAreaFeatures(rings: LngLat[][] | null | undefined): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: rings ? [{ type: 'Feature', geometry: { type: 'Polygon', coordinates: rings }, properties: {} }] : [],
  };
}
