import { sql } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { TEST_DATABASE_URL } from '../../testing/testing.config';
import { createDb, type Tx } from '..';

const { db, close } = createDb(TEST_DATABASE_URL);
afterAll(close);

const MARK = 'prepared-test';

/** Runs a query with a parameter, then says whether the connection kept it as a prepared statement. */
async function isKept(tx: Tx, column: string) {
  await tx.execute(sql`select ${MARK}::text as ${sql.identifier(column)}`);
  const rows = await tx.execute(
    sql`select 1 from pg_prepared_statements where statement like ${`%"${column}"%`} and statement not like '%pg_prepared%'`,
  );
  return rows.length > 0;
}

describe('prepareQueries', () => {
  it('prepares the queries of a transaction and of a savepoint', async () => {
    await db.transaction(async (tx) => {
      expect(await isKept(tx, 'in_transaction')).toBe(true);
      await tx.transaction(async (inner) => {
        expect(await isKept(inner, 'in_savepoint')).toBe(true);
      });
    });
  });
});
