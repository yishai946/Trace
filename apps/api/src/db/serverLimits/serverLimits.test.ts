import { sql } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { createDb } from '..';
import { TEST_DATABASE_URL } from '../../testing/testing.config';
import { limitServer } from '.';

const EXPECTED = {
  jit: 'off',
  max_parallel_maintenance_workers: '0',
  max_parallel_workers_per_gather: '0',
  max_wal_size: '96MB',
  min_wal_size: '32MB',
  shared_buffers: '64MB',
};

describe('the limits of the database server', () => {
  const { db, close } = createDb(TEST_DATABASE_URL);
  // The settings belong to the whole server, so they go back to the server's own.
  afterAll(async () => {
    for (const name of Object.keys(EXPECTED)) await db.execute(sql.raw(`alter system reset ${name}`));
    await db.execute(sql`select pg_reload_conf()`);
    await close();
  });

  it('keeps them on the server, so they stay after a restart', async () => {
    await limitServer(TEST_DATABASE_URL);
    const rows = await db.execute<{ name: string; setting: string }>(
      sql`select name, setting from pg_file_settings where sourcefile like '%postgresql.auto.conf'`,
    );
    expect(Object.fromEntries([...rows].map((row) => [row.name, row.setting]))).toMatchObject(EXPECTED);
  });
});
