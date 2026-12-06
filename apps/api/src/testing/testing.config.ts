import { LOCAL_DATABASE_URL } from '../env';

/** The database the migrations run on. The workers' databases are copies of it. */
export const TEMPLATE_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? LOCAL_DATABASE_URL.replace(/\/trace$/, '/trace_test');

/** The name of the database of worker `workerId`, next to the template: `trace_test_1`, `trace_test_2`. */
export function workerDatabaseUrl(workerId: number | string) {
  const url = new URL(TEMPLATE_DATABASE_URL);
  url.pathname = `${url.pathname}_${workerId}`;
  return url.toString();
}

/**
 * Tests use their own databases next to the development one, so running them never touches dev data. Each Vitest
 * worker has its own database, so test files can run at the same time without sharing rows. Outside a worker (global
 * setup) it is the template database.
 */
export const TEST_DATABASE_URL = process.env.VITEST_POOL_ID
  ? workerDatabaseUrl(process.env.VITEST_POOL_ID)
  : TEMPLATE_DATABASE_URL;

/** The bucket variables a production environment must have. Tests that load a production env spread these in. */
export const TEST_BUCKET_ENV = {
  BUCKET_ENDPOINT: 'https://bucket.example.net',
  BUCKET_NAME: 'trace-test',
  BUCKET_ACCESS_KEY_ID: 'key',
  BUCKET_SECRET_ACCESS_KEY: 'secret',
};
