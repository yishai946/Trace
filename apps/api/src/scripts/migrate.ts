import { runMigrations } from '../db/migrate';
import { limitWal } from '../db/walLimit';
import { loadEnv } from '../env';

const env = loadEnv();
// Before the migrations, whose own writes must fit too. Only the deployed database has a small disk.
if (env.NODE_ENV === 'production') await limitWal(env.DATABASE_URL);
await runMigrations(env.DATABASE_URL);
console.info('Database is up to date.');
