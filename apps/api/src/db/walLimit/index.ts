import { sql } from 'drizzle-orm';
import { createDb } from '..';

/**
 * The disk of the deployed database is 500MB, and Postgres lets its write-ahead log grow to 1GB by default: a burst
 * of writes filled the disk and the server could not start. 128MB leaves the disk to the data; checkpoints only come
 * a little more often. 32MB is the smallest minimum Postgres takes.
 */
const WAL_SETTINGS = { max_wal_size: '128MB', min_wal_size: '32MB' } as const;

/** Sets the limits on the server itself, so they stay after a restart. It needs a superuser. */
export async function limitWal(url: string): Promise<void> {
  const { db, close } = createDb(url);
  try {
    for (const [name, value] of Object.entries(WAL_SETTINGS)) {
      await db.execute(sql.raw(`alter system set ${name} = '${value}'`));
    }
    await db.execute(sql`select pg_reload_conf()`);
  } catch (error) {
    // A smaller log is not worth failing a deploy: the server keeps its earlier limits.
    console.warn('The write-ahead log could not be limited', error);
  } finally {
    await close();
  }
}
