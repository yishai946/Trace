import { terrainAreaFor, type GeoBbox, type LngLat } from '@trace/geo';
import type { Db } from '../../db';
import { terrainTiles } from '../../db/schema';
import { importTerrain, type ImportSources } from './terrain.import';
import { boxOf, findLease, growLease, pruneTerrain, setLeaseStatus } from './terrain.lease';
import type { OsmFeature } from './terrain.osm';
import { loadOsm } from './terrain.osmLoad';
import { assertRoomForTerrain } from './terrain.room';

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

export async function loadRaster(db: Db, sources: TerrainSources, box: GeoBbox, maxDatabaseBytes?: number) {
  const stored = await storedTileKeys(db);
  await importTerrain(db, sources.raster, {
    bbox: box,
    onDemand: true,
    beforeWrite: () => assertRoomForTerrain(db, maxDatabaseBytes),
    // A block counts as stored only when both its elevation and slope tiles are, so a load cut off between the
    // two (they are written in batches) is finished by the next one.
    skip: (layer, key) =>
      layer === 'elevation'
        ? stored.has(`elevation:${key}`) && stored.has(`slope:${key}`)
        : stored.has(`${layer}:${key}`),
  });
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
  options: { pauseMs?: number; maxDatabaseBytes?: number | undefined } = {},
): Promise<void> {
  const lease = await findLease(db, missionId);
  if (!lease) return;
  const box = boxOf(lease);
  try {
    // A retry shows `pending` again, not the old failure.
    await setLeaseStatus(db, missionId, box, { status: 'pending' });
    const { pauseMs = OSM_PAUSE_MS, maxDatabaseBytes } = options;
    await loadRaster(db, sources, box, maxDatabaseBytes);
    await loadOsm(db, box, { fetch: (chunk) => sources.osm(chunk), pauseMs, maxDatabaseBytes });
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
