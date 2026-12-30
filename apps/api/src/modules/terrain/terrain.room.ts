import { sql } from 'drizzle-orm';
import type { Db } from '../../db';

/**
 * How large a small hosted database may grow before terrain stops loading (the default; TERRAIN_MAX_DATABASE_MB
 * overrides it). Its volume holds 434MB, of which the
 * write-ahead log takes up to 96MB and Postgres's own databases about 35MB: a load past this would fill the disk, and
 * Postgres does not start on a full one.
 */
export const DEPLOYED_DATABASE_LIMIT_MB = 280;

/** The limit of this environment: the variable when set, the deployed disk's in production, none elsewhere. */
export function databaseLimitBytes(nodeEnv: string, limitMb: number | undefined): number | undefined {
  const mb = limitMb ?? (nodeEnv === 'production' ? DEPLOYED_DATABASE_LIMIT_MB : undefined);
  return mb === undefined ? undefined : mb * 1024 * 1024;
}

/** Throws once the database reaches `limitBytes`; without a limit (a developer's machine) there is nothing to check. */
export async function assertRoomForTerrain(db: Db, limitBytes: number | undefined): Promise<void> {
  if (limitBytes === undefined) return;
  const [row] = await db.execute<{ bytes: string }>(sql`select pg_database_size(current_database()) as bytes`);
  if (Number(row?.bytes) >= limitBytes) {
    throw new Error('The database is near the size of its disk: no more terrain is loaded');
  }
}
