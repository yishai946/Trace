import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);

/** The osm2pgsql style that sorts OpenStreetMap into the terrain tables. */
export const TERRAIN_STYLE = fileURLToPath(new URL('terrain.lua', import.meta.url));

/** Whether the `osm2pgsql` program (version 1.9 or later, for the flex output) is installed. */
export async function hasOsm2pgsql(): Promise<boolean> {
  try {
    await run('osm2pgsql', ['--version']);
    return true;
  } catch {
    return false;
  }
}

/**
 * Loads an OpenStreetMap file into the tables of `schema` (which must exist), with `terrain.lua`. It uses the slim
 * mode with `--drop`, which keeps the node and way cache in the database instead of memory (about 1 GB of `--cache`
 * is enough for Israel) and removes it when the import ends.
 */
export async function runOsm2pgsql(options: { databaseUrl: string; file: string; schema: string; cacheMb?: number }) {
  const args = [
    '--slim',
    '--drop',
    '--middle-schema',
    options.schema,
    '--output',
    'flex',
    '--style',
    TERRAIN_STYLE,
    '--cache',
    String(options.cacheMb ?? 1000),
    '--database',
    options.databaseUrl,
    options.file,
  ];
  try {
    await run('osm2pgsql', args, {
      env: { ...process.env, TERRAIN_SCHEMA: options.schema },
      maxBuffer: 64 * 1024 * 1024,
    });
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      throw new Error('osm2pgsql is not installed. Install it (apt install osm2pgsql, or brew install osm2pgsql).', {
        cause: error,
      });
    }
    throw error;
  }
}
