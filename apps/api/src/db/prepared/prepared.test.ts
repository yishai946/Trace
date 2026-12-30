import { sql } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { TEST_DATABASE_URL } from '../../testing/testing.config';
import { createDb, type Db, type Tx } from '..';

import { MAX_PREPARED_PARAMETERS } from '.';

const { db, close } = createDb(TEST_DATABASE_URL);
afterAll(close);

const MARK = 'prepared-test';

/** Runs a query with a parameter, then says whether the connection kept it as a prepared statement. */
async function isKept(tx: Db | Tx, column: string) {
  await tx.execute(sql`select ${MARK}::text as ${sql.identifier(column)}`);
  const rows = await tx.execute(
    sql`select 1 from pg_prepared_statements where statement like ${`%"${column}"%`} and statement not like '%pg_prepared%'`,
  );
  return rows.length > 0;
}

describe('prepareQueries', () => {
  it('prepares a query outside a transaction', async () => {
    // The two queries of `isKept` may run on different connections of the pool: ask a few times over.
    const kept = await Promise.all(Array.from({ length: 5 }, () => isKept(db, 'outside')));
    expect(kept).toContain(true);
  });

  it('leaves a long list unprepared, since each length would be another statement', async () => {
    await db.transaction(async (tx) => {
      const values = Array.from({ length: MAX_PREPARED_PARAMETERS + 1 }, (_, i) => sql`${String(i)}::text`);
      await tx.execute(sql`select ${sql.join(values, sql`, `)}, 1 as long_list`);
      const rows = await tx.execute(
        sql`select 1 from pg_prepared_statements where statement like '%as long_list' and statement not like '%pg_prepared%'`,
      );
      expect(rows).toHaveLength(0);
    });
  });

  it('prepares the queries of a transaction and of a savepoint', async () => {
    await db.transaction(async (tx) => {
      expect(await isKept(tx, 'in_transaction')).toBe(true);
      await tx.transaction(async (inner) => {
        expect(await isKept(inner, 'in_savepoint')).toBe(true);
      });
    });
  });
});
