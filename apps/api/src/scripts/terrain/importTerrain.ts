import { sql } from 'drizzle-orm';
import { createDb } from '../../db';
import { runOsm2pgsql } from './osm2pgsql';
import { replaceTerrain } from './replace';

const IMPORT_SCHEMA = 'terrain_import';

/**
 * Imports an OpenStreetMap file into the `terrain` tables of the database. osm2pgsql writes to a staging schema
 * first; only a complete import replaces what was there, so running it again updates the data without duplicates.
 * Returns the number of rows in each table.
 */
export async function importTerrain(databaseUrl: string, file: string, source = file): Promise<Record<string, number>> {
  const { db, close } = createDb(databaseUrl);
  try {
    await db.execute(sql.raw(`drop schema if exists ${IMPORT_SCHEMA} cascade`));
    await db.execute(sql.raw(`create schema ${IMPORT_SCHEMA}`));
    try {
      await runOsm2pgsql({ databaseUrl, file, schema: IMPORT_SCHEMA });
      return await replaceTerrain(db, IMPORT_SCHEMA, source);
    } finally {
      await db.execute(sql.raw(`drop schema if exists ${IMPORT_SCHEMA} cascade`));
    }
  } finally {
    await close();
  }
}
