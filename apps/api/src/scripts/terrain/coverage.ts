import { sql } from 'drizzle-orm';
import { createDb } from '../../db';
import { loadEnv } from '../../env';
import { multiPolygonOfPoly } from './poly';

// Writes the outline of the Geofabrik extract into `<schema>.coverage`, for promote.ts:
//   tsx src/scripts/terrain/coverage.ts <schema>
const POLY_URL = 'https://download.geofabrik.de/asia/israel-and-palestine.poly';

const schema = process.argv[2];
if (!schema) throw new Error('Name the schema of the build');

const response = await fetch(POLY_URL);
if (!response.ok) throw new Error(`Downloading ${POLY_URL} failed: HTTP ${response.status}.`);
const wkt = multiPolygonOfPoly(await response.text());

const { db, close } = createDb(loadEnv().DATABASE_URL);
try {
  await db.execute(
    sql`create table ${sql.identifier(schema)}.coverage as select ST_GeomFromText(${wkt}, 4326) as geom`,
  );
} finally {
  await close();
}
