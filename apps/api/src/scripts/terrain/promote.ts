import { sql } from 'drizzle-orm';
import type { Db } from '../../db';
import { terrainOsmChunks } from '../../db/schema';
import { osmChunksOf } from '../../modules/terrain/terrain.chunks';
import type { Bbox } from '../../modules/terrain/terrain.grid';
import { TERRAIN_LOCK } from '../../modules/terrain/terrain.lease';
import { replaceTerrain } from './replace';

/**
 * Puts a load of the whole country, built elsewhere and restored into `schema`, in place of the server's terrain, in one
 * transaction. The schema holds the OpenStreetMap tables and, unless only those were built, `terrain_tiles`. Afterwards
 * every block of `bbox` counts as loaded, so a mission inside it asks no public server, and nothing of it is deleted
 * when a mission ends. A mission whose terrain was `ready` stays so; the others are asked for again at once.
 */
export async function promoteTerrain(database: Db, schema: string, bbox: Bbox): Promise<Record<string, number>> {
  return database.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(${TERRAIN_LOCK})`);
    const ready = await tx.execute<{ id: string }>(
      sql`select mission_id as id from terrain_leases where status = 'ready'`,
    );
    const counts = await replaceTerrain(tx, schema, 'israel-and-palestine (Geofabrik)');

    const [tiles] = await tx.execute<{ found: boolean }>(
      sql`select to_regclass(${`${schema}.terrain_tiles`}) is not null as found`,
    );
    if (tiles?.found) {
      await tx.execute(sql`
        insert into terrain_tiles (layer, tile_key, rast, on_demand)
        select layer, tile_key, rast, false from ${sql.identifier(schema)}.terrain_tiles
        on conflict (layer, tile_key) do update set rast = excluded.rast, on_demand = false`);
    }

    await tx.insert(terrainOsmChunks).values(osmChunksOf(bbox).map((chunk) => ({ key: chunk.key, preloaded: true })));

    // `updated_at` at the epoch: the next check for missing terrain takes them without waiting.
    await tx.execute(sql`
      update terrain_leases set status = 'failed', error = 'The terrain data was replaced', updated_at = to_timestamp(0)`);
    for (const { id } of ready) {
      await tx.execute(sql`update terrain_leases set status = 'ready', error = null where mission_id = ${id}`);
    }
    return counts;
  });
}
