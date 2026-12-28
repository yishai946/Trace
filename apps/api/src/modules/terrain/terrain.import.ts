import { sql } from 'drizzle-orm';
import type { Db } from '../../db';
import { terrainTiles } from '../../db/schema';
import { elevationTiles, landCoverTiles, type BuiltTile, type LandCoverOptions } from './terrain.build';
import type { Bbox, GridSource } from './terrain.grid';
import { rasterToHexWkb } from './terrain.raster';

export interface ImportSources {
  /** Elevation in meters (Copernicus GLO-30). */
  dem: GridSource;
  /** ESA WorldCover class codes. */
  landCover: GridSource;
}

export interface ImportOptions extends LandCoverOptions {
  bbox: Bbox;
  /** Mark the tiles as loaded for a mission, so they are removed when no mission needs them (#855). */
  onDemand?: boolean;
  /** Called before every batch of tiles is written; throwing stops the import. */
  beforeWrite?: () => Promise<void>;
  /** Called after every written tile, for progress output. */
  onTile?: (tile: BuiltTile, written: number) => void;
}

const BATCH_SIZE = 20;
/** Copernicus GLO-30 has 1 arc second pixels up to 50° of latitude; beyond it the longitude spacing grows. */
const MAX_LATITUDE = 50;

/** Writes tiles over any earlier tile with the same layer and key, so the import can run again on the same or a wider area. */
async function writeTiles(
  db: Db,
  tiles: AsyncIterable<BuiltTile>,
  options: Pick<ImportOptions, 'onTile' | 'beforeWrite'> & { onDemand: boolean },
): Promise<number> {
  const { onTile, beforeWrite, onDemand } = options;
  let written = 0;
  let batch: BuiltTile[] = [];
  const flush = async () => {
    if (batch.length === 0) return;
    await beforeWrite?.();
    await db
      .insert(terrainTiles)
      .values(batch.map((t) => ({ layer: t.layer, tileKey: t.tileKey, rast: rasterToHexWkb(t.tile), onDemand })))
      .onConflictDoUpdate({
        target: [terrainTiles.layer, terrainTiles.tileKey],
        set: { rast: sql`excluded.rast`, onDemand: sql`terrain_tiles.on_demand and excluded.on_demand` },
      });
    for (const tile of batch) {
      written += 1;
      onTile?.(tile, written);
    }
    batch = [];
  };
  for await (const tile of tiles) {
    batch.push(tile);
    if (batch.length >= BATCH_SIZE) await flush();
  }
  await flush();
  return written;
}

/** Loads elevation, slope and land cover of `bbox` into `terrain_tiles`; returns how many tiles were written. */
export async function importTerrain(db: Db, sources: ImportSources, options: ImportOptions): Promise<number> {
  const { bbox, onTile, beforeWrite, onDemand = false, ...landCover } = options;
  if (bbox.south < -MAX_LATITUDE || bbox.north > MAX_LATITUDE) {
    throw new Error(
      `The area must lie between ${MAX_LATITUDE}°S and ${MAX_LATITUDE}°N: further out the DEM pixels are wider than the grid assumes`,
    );
  }
  const elevation = await writeTiles(db, elevationTiles(sources.dem, bbox, undefined, landCover.skip), {
    onTile,
    beforeWrite,
    onDemand,
  });
  const covers = landCoverTiles(sources.landCover, bbox, landCover);
  const cover = await writeTiles(db, covers, { onTile, beforeWrite, onDemand });
  return elevation + cover;
}
