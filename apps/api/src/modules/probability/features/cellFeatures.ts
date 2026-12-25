import type { CellFeatures, CellSlope, LandCoverClass } from '@trace/domain';
import type { Db } from '../../../db';
import { distancesToTerrainAtPoints, terrainAtPoints, type Terrain, type TerrainPoint } from '../../terrain';
import { seaAtPoints } from '../../terrain/terrain.sea';

const METERS_PER_DEGREE_LAT = 111_195;
/** How far from the middle the extra sample points of a cell lie, as a share of its radius (inside the cell). */
const SAMPLE_FRACTION = 0.7;
const SAMPLE_COUNT = 6;

export interface CellSampling {
  /** Center to corner of the cells in meters. With it the slope and cover of a cell come from its middle and six points around it. */
  cellRadiusMeters?: number;
}

/** The middle of the cell, then (when a radius is given) six points at 0.7 of the radius, one every 60 degrees. */
export function samplesOf(point: TerrainPoint, radiusMeters: number | undefined): TerrainPoint[] {
  if (radiusMeters === undefined) return [point];
  const metersPerDegreeLon = METERS_PER_DEGREE_LAT * Math.cos((point.lat * Math.PI) / 180);
  const ring = Array.from({ length: SAMPLE_COUNT }, (_, index) => {
    const angle = (index * 2 * Math.PI) / SAMPLE_COUNT;
    return {
      lon: point.lon + (Math.cos(angle) * SAMPLE_FRACTION * radiusMeters) / metersPerDegreeLon,
      lat: point.lat + (Math.sin(angle) * SAMPLE_FRACTION * radiusMeters) / METERS_PER_DEGREE_LAT,
    };
  });
  return [point, ...ring];
}

export function slopeOf(samples: readonly Terrain[]): CellSlope | null {
  const slopes = samples.flatMap((sample) => sample.slopeDeg ?? []);
  if (slopes.length === 0) return null;
  return { meanDeg: slopes.reduce((sum, deg) => sum + deg, 0) / slopes.length, maxDeg: Math.max(...slopes) };
}

/** The land cover most of the samples have; the middle one decides a tie, since it comes first. */
export function coverOf(samples: readonly Terrain[]): LandCoverClass | null {
  const counts = new Map<LandCoverClass, number>();
  for (const { landCover } of samples) if (landCover) counts.set(landCover, (counts.get(landCover) ?? 0) + 1);
  let best: LandCoverClass | null = null;
  let bestCount = 0;
  for (const [cover, count] of counts) {
    if (count > bestCount) {
      best = cover;
      bestCount = count;
    }
  }
  return best;
}

/**
 * What the terrain layers say about each point (the middle of a cell), in the order given: the distances to the OSM
 * features and the sea, and from the raster layers the land cover and the slope. Every part is null where its layer is
 * not loaded for the area, which is how the terrain of a search that was opened elsewhere looks.
 */
export async function cellFeaturesAtPoints(
  db: Db,
  points: readonly TerrainPoint[],
  { cellRadiusMeters }: CellSampling = {},
): Promise<CellFeatures[]> {
  const samples = points.map((point) => samplesOf(point, cellRadiusMeters));
  const [distances, sea, terrain] = await Promise.all([
    distancesToTerrainAtPoints(db, points),
    seaAtPoints(db, points),
    terrainAtPoints(
      db,
      samples.flat().map(({ lon, lat }): [number, number] => [lon, lat]),
    ),
  ]);
  let at = 0;
  return points.map((_, index) => {
    const own = terrain.slice(at, at + (samples[index]?.length ?? 1));
    at += own.length;
    return {
      distances: distances[index] ?? null,
      inSea: sea[index] ?? null,
      landCover: coverOf(own),
      slope: slopeOf(own),
    };
  });
}
