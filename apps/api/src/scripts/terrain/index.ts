import path from 'node:path';
import { parseArgs } from 'node:util';
import { loadEnv } from '../../env';
import { downloadPbf, ISRAEL_PBF_URL } from './download';
import { importTerrain } from './importTerrain';

// Imports OpenStreetMap terrain (roads, trails, waterways, water, coastline, buildings) into the `terrain` schema.
//   pnpm terrain:import                      downloads Israel from Geofabrik the first time, then reuses the file
//   pnpm terrain:import --refresh            downloads a fresh extract and imports it (the update)
//   pnpm terrain:import --file <path.osm.pbf> imports a file you have (no download)
// Needs osm2pgsql installed. DATABASE_URL picks the database; see docs/DEPLOYMENT.md#terrain-osm.
const { values } = parseArgs({
  options: { file: { type: 'string' }, url: { type: 'string', default: ISRAEL_PBF_URL }, refresh: { type: 'boolean' } },
});

const env = loadEnv();
const file = values.file ?? path.resolve(process.cwd(), '../../.cache/terrain/israel-and-palestine-latest.osm.pbf');
if (!values.file) await downloadPbf(values.url, file, values.refresh ?? false);

const database = new URL(env.DATABASE_URL);
console.info(`Importing ${file} into ${database.host}${database.pathname} ...`);
const started = Date.now();
const counts = await importTerrain(env.DATABASE_URL, file, values.file ? path.basename(file) : values.url);
console.info(`Done in ${Math.round((Date.now() - started) / 1000)} s:`);
for (const [table, count] of Object.entries(counts)) console.info(`  terrain.${table}: ${count}`);
