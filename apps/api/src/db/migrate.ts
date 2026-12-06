import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { createDb } from '.';
import { convertLegacyTracks } from './legacyTracks';

export const MIGRATIONS_FOLDER = fileURLToPath(new URL('../../drizzle', import.meta.url));

/** Applies every pending migration in `apps/api/drizzle`, then converts any stored routes left from before decision 103. */
export async function runMigrations(url: string) {
  const { db, close } = createDb(url);
  try {
    await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
    // Not a migration: turning routes into hex cells needs the app's own code (decision 103).
    await convertLegacyTracks(db);
  } finally {
    await close();
  }
}
