import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { createDb } from '.';
import { recountCells } from './recountCells';

export const MIGRATIONS_FOLDER = fileURLToPath(new URL('../../drizzle', import.meta.url));

/** Applies every pending migration in `apps/api/drizzle`, then counts again the hex cells a migration left out of date. */
export async function runMigrations(url: string) {
  const { db, close } = createDb(url);
  try {
    await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
    // Not a migration: counting cells needs the app's own code.
    await recountCells(db);
  } finally {
    await close();
  }
}
