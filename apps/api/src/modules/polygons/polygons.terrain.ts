import { boundsOf, isInsidePolygon, labelPoint, type LngLat, type Polygon } from '@trace/geo';
import type { PolygonTerrain } from '@trace/schemas';
import { and, eq, isNull } from 'drizzle-orm';
import type { Db } from '../../db';
import { polygons } from '../../db/schema';
import { terrainAtPoints, type Terrain } from '../terrain';
import { findLease } from '../terrain/terrain.lease';
import { selectPolygons, toPolygon } from './polygons.read';

/** At most this many points are read per polygon: enough to know its steepness and cover, cheap for a large one. */
const MAX_SAMPLES = 400;
const SAMPLES_PER_SIDE = Math.floor(Math.sqrt(MAX_SAMPLES));

/** A regular grid over the bounding box of the polygon, the points inside it kept; a point inside it (its label point) when no grid point fell in. */
export function samplePointsOf(polygon: Polygon): LngLat[] {
  const [west, south, east, north] = boundsOf(polygon);
  const points: LngLat[] = [];
  for (let row = 0; row < SAMPLES_PER_SIDE; row += 1) {
    for (let col = 0; col < SAMPLES_PER_SIDE; col += 1) {
      const point: LngLat = [
        west + ((col + 0.5) / SAMPLES_PER_SIDE) * (east - west),
        south + ((row + 0.5) / SAMPLES_PER_SIDE) * (north - south),
      ];
      if (isInsidePolygon(point, polygon)) points.push(point);
    }
  }
  return points.length > 0 ? points : [labelPoint(polygon)];
}

/** The terrain of one polygon from the terrain at its sample points; each part is null where no sample had data. */
export function summarizeTerrain(polygonId: string, samples: readonly Terrain[]): PolygonTerrain {
  const slopes = samples.flatMap((sample) => sample.slopeDeg ?? []);
  const counts = new Map<NonNullable<Terrain['landCover']>, number>();
  for (const { landCover } of samples) if (landCover) counts.set(landCover, (counts.get(landCover) ?? 0) + 1);
  let landCover: PolygonTerrain['landCover'] = null;
  let best = 0;
  for (const [cover, count] of counts) {
    if (count > best) {
      landCover = cover;
      best = count;
    }
  }
  return {
    polygonId,
    slope:
      slopes.length === 0
        ? null
        : { meanDeg: slopes.reduce((sum, deg) => sum + deg, 0) / slopes.length, maxDeg: Math.max(...slopes) },
    landCover,
  };
}

/** Enough for the polygons of a few missions; past it the oldest go. */
const MAX_REMEMBERED = 500;
/**
 * What was already read from loaded terrain, by polygon, shape and load. Saving areas one after another asks for the
 * whole list after each, and reading every polygon's raster tiles again each time takes the database's memory.
 */
const remembered = new Map<string, PolygonTerrain>();

function remember(key: string, terrain: PolygonTerrain) {
  remembered.set(key, terrain);
  const oldest = remembered.keys().next();
  if (remembered.size > MAX_REMEMBERED && !oldest.done) remembered.delete(oldest.value);
}

async function readTerrain(db: Db, items: readonly { id: string; geometry: Polygon }[]): Promise<PolygonTerrain[]> {
  const sampled = items.map((polygon) => samplePointsOf(polygon.geometry));
  const terrain = await terrainAtPoints(db, sampled.flat());
  let at = 0;
  return items.map((polygon, index) => {
    const count = sampled[index]?.length ?? 0;
    const own = terrain.slice(at, at + count);
    at += count;
    return summarizeTerrain(polygon.id, own);
  });
}

/** The steepness and the main land cover of each polygon on the mission's map (UC-C26). */
export async function listPolygonTerrain(db: Db, missionId: string): Promise<PolygonTerrain[]> {
  const rows = await selectPolygons(db).where(and(eq(polygons.missionId, missionId), isNull(polygons.deletedAt)));
  const lease = await findLease(db, missionId);
  // Only a finished load stays as it is, so nothing is remembered while terrain is missing or loading.
  const load = lease?.status === 'ready' ? lease.updatedAt.getTime() : null;
  const items = rows.map(toPolygon).map((polygon) => ({
    ...polygon,
    key: load === null ? null : `${polygon.id}:${load}:${JSON.stringify(polygon.geometry)}`,
  }));
  const known = new Map(
    items.flatMap(({ id, key }) => (key && remembered.has(key) ? [[id, remembered.get(key)]] : [])),
  );
  const unknown = items.filter(({ id }) => !known.has(id));
  for (const [index, terrain] of (await readTerrain(db, unknown)).entries()) {
    known.set(terrain.polygonId, terrain);
    const key = unknown[index]?.key;
    if (key) remember(key, terrain);
  }
  return items.flatMap(({ id }) => known.get(id) ?? []);
}
