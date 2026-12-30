import { eq, sql } from 'drizzle-orm';
import type { Db, Tx } from '../../db';
import { terrainLeases, terrainOsmChunks } from '../../db/schema';
import { osmChunksOf } from '../../modules/terrain/terrain.chunks';
import type { Bbox } from '../../modules/terrain/terrain.grid';
import { TERRAIN_LOCK, boxOf } from '../../modules/terrain/terrain.lease';
import { replaceTerrain } from './replace';

/** The blocks of `bbox` whose middle the extract covers (the `coverage` table of the build). */
async function coveredChunks(tx: Tx, schema: string, bbox: Bbox): Promise<Set<string>> {
  const middles = osmChunksOf(bbox).map(({ key, box }) => ({
    key,
    lng: (box.west + box.east) / 2,
    lat: (box.south + box.north) / 2,
  }));
  const rows = await tx.execute<{ key: string }>(sql`
    select c.key from jsonb_to_recordset(${JSON.stringify(middles)}::jsonb) as c(key text, lng float8, lat float8)
    where exists (select 1 from ${sql.identifier(schema)}.coverage a
      where ST_Contains(a.geom, ST_SetSRID(ST_MakePoint(c.lng, c.lat), 4326)))`);
  return new Set(rows.map((row) => row.key));
}

/**
 * A mission whose terrain was `ready` and lies wholly in loaded blocks stays ready; every other one is asked for again
 * at once (`updated_at` at the epoch: the next check for missing terrain takes it without waiting).
 */
async function renewLeases(tx: Tx, readyIds: ReadonlySet<string>, loaded: ReadonlySet<string>): Promise<void> {
  for (const lease of await tx.select().from(terrainLeases)) {
    const stays = readyIds.has(lease.missionId) && osmChunksOf(boxOf(lease)).every((chunk) => loaded.has(chunk.key));
    await tx
      .update(terrainLeases)
      .set(
        stays
          ? { status: 'ready', error: null }
          : { status: 'failed', error: 'The terrain data was replaced', updatedAt: new Date(0) },
      )
      .where(eq(terrainLeases.missionId, lease.missionId));
  }
}

/**
 * Puts a load of the whole country, built elsewhere and restored into `schema`, in place of the server's terrain, in one
 * transaction. The schema holds the OpenStreetMap tables, the `coverage` of the extract and, unless only OpenStreetMap
 * was built, `terrain_tiles`. Afterwards every block of `bbox` that the extract covers counts as loaded, so a mission
 * there asks no public server, and nothing of it is deleted when a mission ends.
 */
export async function promoteTerrain(database: Db, schema: string, bbox: Bbox): Promise<Record<string, number>> {
  return database.transaction(async (tx) => {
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

    // Only now, so missions can be opened and edited while the data above is copied.
    await tx.execute(sql`select pg_advisory_xact_lock(${TERRAIN_LOCK})`);
    const loaded = await coveredChunks(tx, schema, bbox);
    if (loaded.size === 0)
      throw new Error('The coverage of the extract holds no block; the terrain was left as it was');
    await tx.insert(terrainOsmChunks).values([...loaded].map((key) => ({ key, preloaded: true })));
    await renewLeases(tx, new Set(ready.map((row) => row.id)), loaded);
    return counts;
  });
}
