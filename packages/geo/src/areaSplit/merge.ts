import { feature, featureCollection } from '@turf/helpers';
import turfUnion from '@turf/union';
import type { LngLatPolygon } from '../simplify';

/** Joins two neighbouring areas into one polygon, or null when they do not touch: the union would be two pieces. */
export function mergePolygons(first: LngLatPolygon, second: LngLatPolygon): LngLatPolygon | null {
  const joined = turfUnion(featureCollection([feature(first), feature(second)]));
  if (!joined || joined.geometry.type !== 'Polygon') return null;
  return {
    type: 'Polygon',
    coordinates: joined.geometry.coordinates.map((ring) => ring.map(([lon = 0, lat = 0]) => [lon, lat])),
  };
}
