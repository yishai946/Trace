import { sql } from 'drizzle-orm';
import type { Db } from '../../db';
import { TERRAIN_FEATURES, TERRAIN_TABLES, terrainColumns } from '../../modules/terrain/terrain.tables';

/**
 * Replaces the contents of the `terrain` tables with those of `schema` (where osm2pgsql wrote the import in WGS84, which
 * is moved to ITM here), in one
 * transaction: readers wait for the copy and then see the new data, and a failure keeps the old data. An import with
 * no rows at all is refused, so a bad download never empties the terrain.
 */
export async function replaceTerrain(db: Db, schema: string, source: string): Promise<Record<string, number>> {
  return db.transaction(async (tx) => {
    const counts: Record<string, number> = {};
    for (const feature of TERRAIN_FEATURES) {
      const name = TERRAIN_TABLES[feature];
      const [row] = await tx.execute<{ count: number }>(
        sql.raw(`select count(*)::int as count from ${schema}.${name}`),
      );
      counts[name] = row?.count ?? 0;
    }
    if (Object.values(counts).every((count) => count === 0)) {
      throw new Error(`The import in schema "${schema}" has no rows; the terrain was left as it was.`);
    }
    for (const feature of TERRAIN_FEATURES) {
      const name = TERRAIN_TABLES[feature];
      const columns = [...terrainColumns(feature), 'geom'];
      const values = [...terrainColumns(feature), 'ST_Transform(geom, 2039)'];
      await tx.execute(sql.raw(`truncate terrain.${name}`));
      await tx.execute(
        sql.raw(
          `insert into terrain.${name} (${columns.join(', ')}) select ${values.join(', ')} from ${schema}.${name}`,
        ),
      );
    }
    // Rows loaded for missions went with the truncate: they are loaded again when a mission asks (#855).
    await tx.execute(sql`delete from terrain_osm_chunks`);
    await tx.execute(sql`update terrain_leases set status = 'pending'`);
    await tx.execute(sql`
      insert into terrain.import_info (id, source, imported_at) values (1, ${source}, now())
      on conflict (id) do update set source = excluded.source, imported_at = excluded.imported_at
    `);
    for (const name of Object.values(TERRAIN_TABLES)) await tx.execute(sql.raw(`analyze terrain.${name}`));
    return counts;
  });
}
