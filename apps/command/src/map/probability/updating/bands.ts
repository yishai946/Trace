import { distanceMeters, type LngLat } from '@trace/geo';
import type { MapProbabilityCell } from '@trace/map';

/** How many rings the wave is made of. */
export const BANDS = 8;

/** Cells colder than this are barely drawn, so the wave does not light them either. */
const FAINT = 0.05;

const centerOf = (ring: LngLat[]): LngLat => {
  const sum = ring.reduce<LngLat>((total, [lng, lat]) => [total[0] + lng, total[1] + lat], [0, 0]);
  return [sum[0] / ring.length, sum[1] / ring.length];
};

/** The cells grouped into rings around the last known point, one shape per ring: what the wave lights in turn. */
export function bandFeatures(
  cells: MapProbabilityCell[],
  origin: LngLat,
): GeoJSON.FeatureCollection<GeoJSON.MultiPolygon> {
  const far = cells
    .filter((cell) => cell.heat >= FAINT)
    .map((cell) => ({ cell, meters: distanceMeters(origin, centerOf(cell.ring)) }));
  const range = far.reduce((max, { meters }) => Math.max(max, meters), 0) || 1;
  const bands: LngLat[][][][] = Array.from({ length: BANDS }, () => []);
  for (const { cell, meters } of far) {
    const first = cell.ring[0];
    if (!first) continue;
    const closed = [...cell.ring, first];
    bands[Math.min(BANDS - 1, Math.floor((meters / range) * BANDS))]?.push([closed]);
  }
  return {
    type: 'FeatureCollection',
    features: bands.map((coordinates, band) => ({
      type: 'Feature',
      properties: { band },
      geometry: { type: 'MultiPolygon', coordinates },
    })),
  };
}
