import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { prepareQueries } from './prepared';
import * as schema from './schema';

export { schema };

/**
 * Each connection is a Postgres process, and one that has read terrain keeps PostGIS and GDAL in memory: few at once,
 * and an idle one is closed to give the memory back.
 */
const POOL = { max: 5, idle_timeout: 30 } as const;

export function createDb(url: string) {
  // A prepared statement may settle on one plan for any parameters; geometry queries need a plan for the ones given.
  const connection = { plan_cache_mode: 'force_custom_plan' };
  const client = postgres(url, { ...POOL, connection, onnotice: () => {} });
  prepareQueries(client);
  const db = drizzle(client, { schema, casing: 'snake_case' });
  return { db, close: () => client.end() };
}

export type Db = ReturnType<typeof createDb>['db'];

/** The transaction handle inside `db.transaction`. */
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
