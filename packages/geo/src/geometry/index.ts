import turfArea from '@turf/area';
import turfBbox from '@turf/bbox';
import booleanPointInPolygon from '@turf/boolean-point-in-polygon';
import kinks from '@turf/kinks';
import pointToPolygonDistance from '@turf/point-to-polygon-distance';
import type { GeoJSON, Position } from 'geojson';
import type { Bounds, LngLat, Polygon } from '../types';

export function isInsidePolygon(point: LngLat, polygon: Polygon): boolean {
  return booleanPointInPolygon(point, polygon);
}

/** Meters from the point to the polygon boundary when the point is outside; 0 when inside or on the boundary. */
export function distanceOutsideMeters(point: LngLat, polygon: Polygon): number {
  return Math.max(0, pointToPolygonDistance(point, polygon, { units: 'meters' }));
}

const EARTH_RADIUS_METERS = 6_371_008.8;

/** Great-circle distance in meters between two points (haversine). */
export function distanceMeters(a: LngLat, b: LngLat): number {
  const rad = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = rad(b[1] - a[1]);
  const dLng = rad(b[0] - a[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** The initial bearing from `from` to `to`, in degrees clockwise from north, 0 to 360. */
export function bearingDegrees(from: LngLat, to: LngLat): number {
  const rad = (degrees: number) => (degrees * Math.PI) / 180;
  const dLng = rad(to[0] - from[0]);
  const y = Math.sin(dLng) * Math.cos(rad(to[1]));
  const x =
    Math.cos(rad(from[1])) * Math.sin(rad(to[1])) - Math.sin(rad(from[1])) * Math.cos(rad(to[1])) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/** The length of a route through the points in order, in meters; 0 for fewer than two points. */
export function routeLengthMeters(points: readonly LngLat[]): number {
  return points.reduce((total, point, i) => {
    const previous = points[i - 1];
    return previous ? total + distanceMeters(previous, point) : total;
  }, 0);
}

export interface PositionedItem<Id> {
  id: Id;
  position: LngLat;
}

/**
 * Items that would be outside the polygon, with their distance from it.
 * Used before saving a polygon edit (UC-C06): active searchers left outside the new boundary trigger a warning.
 */
export function findOutside<Id>(items: PositionedItem<Id>[], polygon: Polygon): { id: Id; meters: number }[] {
  return items
    .map((item) => ({ id: item.id, meters: distanceOutsideMeters(item.position, polygon) }))
    .filter((item) => item.meters > 0);
}

export function areaSquareMeters(polygon: Polygon): number {
  return turfArea(polygon);
}

export function boundsOf(geojson: GeoJSON): Bounds {
  const [west, south, east, north] = turfBbox(geojson);
  return [west, south, east, north];
}

/**
 * A valid search area: no ring crosses itself or another ring, every hole lies inside the outer ring, and no hole lies
 * inside another hole. Drawing already blocks crossings; the server checks again before saving.
 */
export function isValidPolygon(polygon: Polygon): boolean {
  if (kinks(polygon).features.length > 0) return false;
  const [shell, ...holes] = polygon.coordinates;
  if (!shell) return false;
  const ringPolygon = (ring: Position[]): Polygon => ({ type: 'Polygon', coordinates: [ring] });
  // Rings do not cross (checked above), so testing every vertex is enough to know where a ring lies.
  const within = (ring: Position[], container: Position[]) =>
    ring.every((point) => booleanPointInPolygon(point, ringPolygon(container)));
  return holes.every((hole, i) => within(hole, shell) && holes.every((other, j) => i === j || !within(hole, other)));
}
