import { createDb } from '../../db';
import { loadEnv } from '../../env';
import { ISRAEL_BBOX } from '../../modules/terrain/terrain.grid';
import { promoteTerrain } from './promote';

// Run on the server by deploy/load-terrain.sh, after it restored a build of the whole country into a staging schema:
//   node --import tsx src/scripts/terrain/load.ts <schema>
const schema = process.argv[2];
if (!schema) throw new Error('Name the schema that holds the new terrain');

const { db, close } = createDb(loadEnv().DATABASE_URL);
try {
  const counts = await promoteTerrain(db, schema, ISRAEL_BBOX);
  for (const [table, count] of Object.entries(counts)) console.info(`terrain.${table}: ${count}`);
} finally {
  await close();
}
