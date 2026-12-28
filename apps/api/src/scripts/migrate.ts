import { runMigrations } from '../db/migrate';
import { limitServer } from '../db/serverLimits';
import { loadEnv } from '../env';

const env = loadEnv();
// Before the migrations, whose own writes must fit too. Only the deployed database has a small disk.
if (env.NODE_ENV === 'production') await limitServer(env.DATABASE_URL);
await runMigrations(env.DATABASE_URL);
console.info('Database is up to date.');
