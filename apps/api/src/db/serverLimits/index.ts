import { sql } from 'drizzle-orm';
import { createDb } from '..';

/**
 * A small hosted database has a 500MB disk and 512MB of memory, and Postgres's defaults assume far more: it lets the
 * write-ahead log grow to 1GB, which filled the disk, and a burst of queries got it killed for memory.
 */
const SERVER_SETTINGS = {
  // Checkpoints only come a little more often. 32MB is the smallest minimum Postgres takes.
  max_wal_size: '96MB',
  min_wal_size: '32MB',
  // Compiling a query and splitting it between processes each take memory that these small queries do not repay.
  jit: 'off',
  max_parallel_workers_per_gather: '0',
  max_parallel_maintenance_workers: '0',
  // Read when Postgres starts, so it counts from the next restart; the rest count at once.
  shared_buffers: '64MB',
} as const;

/** Sets the limits on the server itself, so they stay after a restart. It needs a superuser. */
export async function limitServer(url: string): Promise<void> {
  const { db, close } = createDb(url);
  // Smaller limits are not worth failing a deploy: the server keeps its earlier one for a setting it refuses.
  const warn = (error: unknown) => console.warn('The database server could not be limited', error);
  try {
    for (const [name, value] of Object.entries(SERVER_SETTINGS)) {
      await db.execute(sql.raw(`alter system set ${name} = '${value}'`)).catch(warn);
    }
    await db.execute(sql`select pg_reload_conf()`).catch(warn);
  } finally {
    await close();
  }
}
