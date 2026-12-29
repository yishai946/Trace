import { isInsidePolygon } from '../geometry';
import { bearingOf, lngLatOf, local, nearestOnLines } from '../nearestOnLines';
import type { LngLat, Polygon } from '../types';

/** Where the polygon is nearest to someone outside it. */
export interface WayToPolygon {
  /** The nearest point of the polygon's border. */
  point: LngLat;
  distanceMeters: number;
  /** The compass bearing to it, degrees clockwise from north. */
  bearingDegrees: number;
}

/**
 * How far and which way the polygon's border is from a position outside it; null from inside. Only a straight line:
 * nothing is known about water or a cliff on the way (UC-S04).
 */
export function wayToPolygon(position: LngLat, polygon: Polygon): WayToPolygon | null {
  if (isInsidePolygon(position, polygon)) return null;
  const rings = polygon.coordinates.map((ring) => ring.map(([lng = 0, lat = 0]): LngLat => [lng, lat]));
  const nearest = nearestOnLines(position, rings);
  if (!nearest) return null;
  return {
    point: lngLatOf(nearest.point),
    distanceMeters: Math.round(nearest.meters),
    bearingDegrees: Math.round(bearingOf(local(position), nearest.point)) % 360,
  };
}
