import type { LngLat } from '../types';

/** A box in WGS84 degrees. */
export interface GeoBbox {
  west: number;
  south: number;
  east: number;
  north: number;
}

const METERS_PER_DEGREE = (6_371_008.8 * Math.PI) / 180;

/** The heat map reaches the 95% distance of the category plus 20% (decision of the V1 research). */
export const HEAT_MAP_REACH_FACTOR = 1.2;

/** Extra ground around the heat map's reach, so a small change to the map never leaves a gap: the larger of this and a quarter of the reach. */
export const TERRAIN_MARGIN_MIN_METERS = 2000;
export const TERRAIN_MARGIN_FRACTION = 0.25;

/**
 * The furthest from the last known point that terrain is loaded, whatever the category: the database is small, and the
 * user chose this over a map that is exact further out (it changes the probability by a few percent). Search areas
 * beyond it still get their terrain (decision 135).
 */
export const TERRAIN_REACH_MAX_METERS = 15_000;

/** The distance from the last known point (or the sighting) up to which the terrain is loaded, margin included. */
export function terrainReachMeters(radius95Meters: number): number {
  const reach = radius95Meters * HEAT_MAP_REACH_FACTOR;
  return Math.min(
    TERRAIN_REACH_MAX_METERS,
    reach + Math.max(TERRAIN_MARGIN_MIN_METERS, reach * TERRAIN_MARGIN_FRACTION),
  );
}

/** The box that holds the circle of `meters` around `center`. */
export function bboxAround(center: LngLat, meters: number): GeoBbox {
  const dLat = meters / METERS_PER_DEGREE;
  const dLng = meters / (METERS_PER_DEGREE * Math.max(Math.cos((center[1] * Math.PI) / 180), 0.01));
  return { west: center[0] - dLng, south: center[1] - dLat, east: center[0] + dLng, north: center[1] + dLat };
}

export function padBbox(box: GeoBbox, meters: number): GeoBbox {
  const midLat = (box.south + box.north) / 2;
  const dLat = meters / METERS_PER_DEGREE;
  const dLng = meters / (METERS_PER_DEGREE * Math.max(Math.cos((midLat * Math.PI) / 180), 0.01));
  return { west: box.west - dLng, south: box.south - dLat, east: box.east + dLng, north: box.north + dLat };
}

export function bboxOfPoints(points: readonly LngLat[]): GeoBbox | null {
  if (points.length === 0) return null;
  let box: GeoBbox = { west: Infinity, south: Infinity, east: -Infinity, north: -Infinity };
  for (const [lng, lat] of points) {
    box = {
      west: Math.min(box.west, lng),
      south: Math.min(box.south, lat),
      east: Math.max(box.east, lng),
      north: Math.max(box.north, lat),
    };
  }
  return box;
}

export function unionBbox(a: GeoBbox, b: GeoBbox): GeoBbox {
  return {
    west: Math.min(a.west, b.west),
    south: Math.min(a.south, b.south),
    east: Math.max(a.east, b.east),
    north: Math.max(a.north, b.north),
  };
}

export function bboxContains(outer: GeoBbox, inner: GeoBbox): boolean {
  return (
    outer.west <= inner.west && outer.south <= inner.south && outer.east >= inner.east && outer.north >= inner.north
  );
}

export interface TerrainNeed {
  /** Where the missing person was last known (or seen). */
  center: LngLat;
  /** The 95% distance of the missing person's category, in meters. */
  radius95Meters: number;
  /** The search areas of the mission, which may lie outside the heat map's reach. */
  polygons?: readonly (readonly LngLat[])[];
}

/**
 * The area whose terrain a mission needs: the reach of the heat map around the center with a margin, up to
 * `TERRAIN_REACH_MAX_METERS`, and every search area with the minimum margin, as one box.
 */
export function terrainAreaFor(need: TerrainNeed): GeoBbox {
  let box = bboxAround(need.center, terrainReachMeters(need.radius95Meters));
  for (const ring of need.polygons ?? []) {
    const polygonBox = bboxOfPoints(ring);
    if (polygonBox) box = unionBbox(box, padBbox(polygonBox, TERRAIN_MARGIN_MIN_METERS));
  }
  return box;
}
