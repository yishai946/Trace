import postgres from 'postgres';
import type { TestProject } from 'vitest/node';
import { runMigrations } from '../db/migrate';
import { TEMPLATE_DATABASE_URL, workerDatabaseUrl } from './testing.config';

function databaseName(databaseUrl: string) {
  return new URL(databaseUrl).pathname.slice(1);
}

/**
 * Vitest global setup: recreates the template test database, applies the migrations once per run, and copies it to
 * one database per worker, so the test files can run at the same time.
 */
export default async function setup(project: TestProject) {
  const workers = Number(project.config.maxWorkers);
  if (!Number.isInteger(workers) || workers < 1) {
    throw new Error('Set TEST_WORKERS to a whole number: every worker needs its own test database.');
  }
  const url = new URL(TEMPLATE_DATABASE_URL);
  const name = databaseName(TEMPLATE_DATABASE_URL);
  const admin = new URL(url);
  admin.pathname = '/postgres';

  const sql = postgres(admin.toString(), { max: 1, onnotice: () => {} });
  try {
    await sql`select 1`;
  } catch (error) {
    await sql.end();
    throw new Error(`Cannot reach the test database at ${url.host}. Start it with: docker compose up -d db`, {
      cause: error,
    });
  }
  try {
    await sql.unsafe(`drop database if exists "${name}" with (force)`);
    await sql.unsafe(`create database "${name}"`);
  } finally {
    await sql.end();
  }
  await runMigrations(TEMPLATE_DATABASE_URL);

  const copier = postgres(admin.toString(), { max: 1, onnotice: () => {} });
  try {
    for (let worker = 1; worker <= workers; worker += 1) {
      const workerName = databaseName(workerDatabaseUrl(worker));
      await copier.unsafe(`drop database if exists "${workerName}" with (force)`);
      await copier.unsafe(`create database "${workerName}" template "${name}"`);
    }
  } finally {
    await copier.end();
  }
}
