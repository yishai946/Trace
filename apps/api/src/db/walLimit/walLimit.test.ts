import { sql } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { createDb } from '..';
import { TEST_DATABASE_URL } from '../../testing/testing.config';
import { limitWal } from '.';

describe('the write-ahead log limit', () => {
  const { db, close } = createDb(TEST_DATABASE_URL);
  // The settings belong to the whole server, so the developer's own are put back.
  afterAll(async () => {
    await db.execute(sql`alter system reset max_wal_size`);
    await db.execute(sql`alter system reset min_wal_size`);
    await db.execute(sql`select pg_reload_conf()`);
    await close();
  });

  it('keeps the limits on the server, so they stay after a restart', async () => {
    await limitWal(TEST_DATABASE_URL);
    const rows = await db.execute<{ name: string; setting: string }>(
      sql`select name, setting from pg_file_settings where name in ('max_wal_size', 'min_wal_size')
        and sourcefile like '%postgresql.auto.conf' order by name`,
    );
    expect([...rows]).toEqual([
      { name: 'max_wal_size', setting: '128MB' },
      { name: 'min_wal_size', setting: '32MB' },
    ]);
  });
});
