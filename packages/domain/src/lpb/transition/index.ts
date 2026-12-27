type LngLat = readonly [number, number];

/**
 * The strip where the temperate and the dry climate meet, from Beersheba to the Judean Desert. The specification (UC-C24)
 * says to show both maps there but does not place it; this is our own estimate (decision of #884), drawn around the belt
 * between the 200 and 400 mm isohyets of the long-term annual rainfall (Israel Meteorological Service) where the climate
 * classes of Köppen-Geiger change from Mediterranean (Csa) to semi-arid and arid (BSh, BWh). It is a plain polygon so that
 * it can be moved by editing these points; its test names places inside and outside it.
 */
export const TRANSITION_ZONE: { origin: 'estimate'; reason: string; ring: readonly LngLat[] } = {
  origin: 'estimate',
  reason:
    'Our estimate of the belt between 200 and 400 mm of yearly rain, from Beersheba to the Judean Desert, where the climate turns from temperate to dry. The book gives no boundary.',
  /** Longitude and latitude, closed (the last point is the first). */
  ring: [
    [34.55, 31.1],
    [34.55, 31.45],
    [34.9, 31.55],
    [35.2, 31.7],
    [35.3, 32.0],
    [35.5, 32.0],
    [35.5, 31.2],
    [35.3, 31.0],
    [34.55, 31.1],
  ],
};

/** Even-odd test of a point against a ring. Fine at this scale: the zone is far smaller than the planet. */
function insideRing(point: LngLat, ring: readonly LngLat[]): boolean {
  const [x, y] = point;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi = 0, yi = 0] = ring[i] ?? [];
    const [xj = 0, yj = 0] = ring[j] ?? [];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** The climate of a place, as far as the book's two columns are concerned. */
export type ClimateAt = 'temperate' | 'dry' | 'transition';

/** South of this latitude (the Negev highlands, the Arava) the climate is dry; our estimate, like the zone. */
const DRY_SOUTH_OF_LATITUDE = 31.0;

/**
 * The climate column of the book that a point falls in: `transition` inside the zone, `dry` south of it, `temperate`
 * elsewhere in the country. One function for every caller (the map's two tables, a ground inferred from the last known
 * point), so the boundary lives in one place. An estimate of ours, not the book's.
 */
export function climateAt(point: LngLat): ClimateAt {
  if (insideRing(point, TRANSITION_ZONE.ring)) return 'transition';
  return point[1] < DRY_SOUTH_OF_LATITUDE ? 'dry' : 'temperate';
}

/** Whether the last known point lies in the zone where both climates' maps are shown (UC-C24). */
export function inTransitionZone(point: LngLat): boolean {
  return climateAt(point) === 'transition';
}

/**
 * The ground of the other climate with the same relief, for the second map of the zone. Urban has none (it is one
 * table, not a climate), and neither has a mission with no ground named.
 */
export function counterpartGround(terrainType: string | null): string | null {
  const match = /^(temperate|dry)-(mountain|flat)$/.exec(terrainType ?? '');
  if (!match?.[1] || !match[2]) return null;
  return `${match[1] === 'temperate' ? 'dry' : 'temperate'}-${match[2]}`;
}

export interface MapMass {
  /** Probability of each cell. */
  probabilities: readonly number[];
  /** What is outside the cells (the rest of the world). */
  row: number;
}

export interface Envelope extends MapMass {
  /** What every raw maximum was multiplied by to make the total 1 again. At most 1. */
  scale: number;
}

/**
 * The envelope of two maps over the same cells: each cell gets the higher of its two probabilities, so no place either
 * map finds likely is missed. The maxima add up to more than 1, so every cell and the rest of the world are scaled by the
 * same factor to make the total 1 again. Cells keep their order relative to each other, so the containment lines, the
 * legend and the recommended area (all read from the probabilities) stay correct.
 */
export function envelopeOf(a: MapMass, b: MapMass): Envelope {
  if (a.probabilities.length !== b.probabilities.length) {
    throw new RangeError('The two maps must have the same cells');
  }
  const maxima = a.probabilities.map((p, index) => Math.max(p, b.probabilities[index] ?? 0));
  const row = Math.max(a.row, b.row);
  const total = maxima.reduce((sum, p) => sum + p, 0) + row;
  const scale = total > 0 ? 1 / total : 1;
  return { probabilities: maxima.map((p) => p * scale), row: row * scale, scale };
}
