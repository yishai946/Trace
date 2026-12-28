import { terrainAreaFor, type GeoBbox, type LngLat } from '@trace/geo';
import type { Db } from '../../db';
import { terrainOsmChunks, terrainTiles } from '../../db/schema';
import { osmChunksOf } from './terrain.chunks';
import { importTerrain, type ImportSources } from './terrain.import';
import { boxOf, findLease, growLease, pruneTerrain, setLeaseStatus } from './terrain.lease';
import type { OsmFeature } from './terrain.osm';
import { writeOsmFeatures } from './terrain.osmWrite';

/** Where the data comes from; tests give small stand-ins, production the public buckets and Overpass. */
export interface TerrainSources {
  raster: ImportSources;
  osm(box: GeoBbox): Promise<OsmFeature[]>;
}

/** Pause between two Overpass requests, to stay within the public servers' fair use. */
const OSM_PAUSE_MS = 1000;

async function storedTileKeys(db: Db): Promise<Set<string>> {
  const rows = await db.select({ layer: terrainTiles.layer, key: terrainTiles.tileKey }).from(terrainTiles);
  return new Set(rows.map((row) => `${row.layer}:${row.key}`));
}

export async function loadRaster(db: Db, sources: TerrainSources, box: GeoBbox) {
  const stored = await storedTileKeys(db);
  await importTerrain(db, sources.raster, {
    bbox: box,
    onDemand: true,
    // A block counts as stored only when both its elevation and slope tiles are, so a load cut off between the
    // two (they are written in batches) is finished by the next one.
    skip: (layer, key) =>
      layer === 'elevation'
        ? stored.has(`elevation:${key}`) && stored.has(`slope:${key}`)
        : stored.has(`${layer}:${key}`),
  });
}

async function loadOsm(db: Db, sources: TerrainSources, box: GeoBbox, pauseMs: number) {
  const done = new Set((await db.select({ key: terrainOsmChunks.key }).from(terrainOsmChunks)).map((c) => c.key));
  const missing = osmChunksOf(box).filter((chunk) => !done.has(chunk.key));
  for (const [index, chunk] of missing.entries()) {
    if (index > 0 && pauseMs > 0) await new Promise((resolve) => setTimeout(resolve, pauseMs));
    await writeOsmFeatures(db, await sources.osm(chunk.box));
    await db.insert(terrainOsmChunks).values({ key: chunk.key }).onConflictDoNothing();
  }
}

/**
 * Loads the terrain a mission needs and nothing more: the elevation, slope and land cover tiles and the OpenStreetMap
 * blocks that are not stored yet. A failure marks the lease `failed` with the reason and is thrown, so the job queue
 * tries again later; what was loaded before the failure stays and is not loaded twice.
 */
export async function loadMissionTerrain(
  db: Db,
  sources: TerrainSources,
  missionId: string,
  options: { pauseMs?: number } = {},
): Promise<void> {
  const lease = await findLease(db, missionId);
  if (!lease) return;
  const box = boxOf(lease);
  try {
    // A retry shows `pending` again, not the old failure.
    await setLeaseStatus(db, missionId, box, { status: 'pending' });
    // Different servers, so the two load side by side. Both are waited for, so a failure of one never leaves the other
    // writing after the lease was already marked.
    const loads = await Promise.allSettled([
      loadRaster(db, sources, box),
      loadOsm(db, sources, box, options.pauseMs ?? OSM_PAUSE_MS),
    ]);
    for (const load of loads) if (load.status === 'rejected') throw load.reason;
    await setLeaseStatus(db, missionId, box, { status: 'ready' });
  } catch (error) {
    await setLeaseStatus(db, missionId, box, {
      status: 'failed',
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  } finally {
    // The mission may have ended while this ran: what was written for it is not needed by anyone.
    if (!(await findLease(db, missionId))) await pruneTerrain(db);
  }
}

/** Says what a mission needs; `radius95Meters` comes from the missing person's category. */
export async function requestMissionTerrain(
  db: Db,
  missionId: string,
  need: { center: LngLat; radius95Meters: number; polygons?: readonly (readonly LngLat[])[] },
): Promise<{ loadNeeded: boolean }> {
  const { loadNeeded } = await growLease(db, missionId, terrainAreaFor(need));
  return { loadNeeded };
}
