import turfDifference from '@turf/difference';
import { feature, featureCollection } from '@turf/helpers';
import { areaSquareMeters } from '../geometry';
import type { LngLatPolygon } from '../simplify';

const rings = (coordinates: number[][][]): LngLatPolygon['coordinates'] =>
  coordinates.map((ring) => ring.map(([lon = 0, lat = 0]) => [lon, lat]));

/**
 * What is left of `area` once `cut` is taken out of it: the biggest piece when it falls apart in several, and null when
 * nothing is left.
 */
export function clipPolygon(area: LngLatPolygon, cut: LngLatPolygon): LngLatPolygon | null {
  const left = turfDifference(featureCollection([feature(area), feature(cut)]));
  if (!left) return null;
  const pieces: LngLatPolygon[] =
    left.geometry.type === 'Polygon'
      ? [{ type: 'Polygon', coordinates: rings(left.geometry.coordinates) }]
      : left.geometry.coordinates.map((coordinates) => ({ type: 'Polygon', coordinates: rings(coordinates) }));
  const biggest = pieces.reduce<LngLatPolygon | null>(
    (best, piece) => (!best || areaSquareMeters(piece) > areaSquareMeters(best) ? piece : best),
    null,
  );
  return biggest;
}
