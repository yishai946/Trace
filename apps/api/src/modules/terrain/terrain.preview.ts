import { GROUND_SAMPLE_RADII_M, type InferredGround } from '@trace/domain';
import type { GeoBbox, LngLat } from '@trace/geo';
import type { Db } from '../../db';
import { inferredGroundAt } from './terrain.ground';
import { loadRaster, type TerrainSources } from './terrain.onDemand';

const METERS_PER_DEGREE = 111_320;
/** How long a request waits for the terrain around a point; after it the answer is "not known yet" and the load goes on. */
export const GROUND_PREVIEW_WAIT_MS = 8000;

/** The box the ground type reads: the widest sample ring around the point, and a little more. */
function sampleBox([lng, lat]: LngLat): GeoBbox {
  const radius = Math.max(...GROUND_SAMPLE_RADII_M) * 1.1;
  const dLat = radius / METERS_PER_DEGREE;
  const dLng = radius / (METERS_PER_DEGREE * Math.cos((lat * Math.PI) / 180));
  return { west: lng - dLng, south: lat - dLat, east: lng + dLng, north: lat + dLat };
}

/** Loads running now, by the point's rounded position, so two requests for one place wait for one load. */
const running = new Map<string, Promise<void>>();

function loadAround(db: Db, sources: TerrainSources, center: LngLat, log: (error: unknown) => void): Promise<void> {
  const key = center.map((value) => value.toFixed(3)).join(',');
  const existing = running.get(key);
  if (existing) return existing;
  const load = loadRaster(db, sources, sampleBox(center))
    .catch(log)
    .finally(() => running.delete(key));
  running.set(key, load);
  return load;
}

/**
 * The ground around a point before its mission exists (UC-C02, decision 127). It reads stored terrain; where there is
 * none it loads only the elevation and land cover tiles around the point (the OpenStreetMap layers are not needed for
 * the ground), waits up to `waitMs`, and answers null if the load is not done by then. The tiles stay stored as
 * on-demand terrain, so the mission that opens there finds them loaded, and they are deleted with the next prune when
 * no mission needs them.
 */
export async function previewGround(
  db: Db,
  sources: TerrainSources | undefined,
  center: LngLat,
  options: { waitMs?: number; log?: (error: unknown) => void } = {},
): Promise<InferredGround | null> {
  const stored = await inferredGroundAt(db, center);
  if (stored || !sources) return stored;
  const load = loadAround(db, sources, center, options.log ?? (() => undefined));
  const waitMs = options.waitMs ?? GROUND_PREVIEW_WAIT_MS;
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, waitMs);
  });
  await Promise.race([load, timeout]);
  clearTimeout(timer);
  return inferredGroundAt(db, center);
}
