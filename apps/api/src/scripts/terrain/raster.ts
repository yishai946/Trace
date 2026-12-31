import path from 'node:path';
import { createDb } from '../../db';
import { LOCAL_DATABASE_URL } from '../../env';
import { fileSource, withForestLoss } from '../../modules/terrain/terrain.forestLoss';
import { ISRAEL_BBOX, type Bbox } from '../../modules/terrain/terrain.grid';
import { importTerrain } from '../../modules/terrain/terrain.import';
import { TERRAIN_ATTRIBUTION, copernicusDem, worldCover } from '../../modules/terrain/terrain.sources';

const USAGE = `Loads elevation, slope and land cover into terrain_tiles (DATABASE_URL, or the local database).

  pnpm --filter @trace/api terrain:import-raster [--bbox west,south,east,north] [--step 3] [--forest-loss mask.tif]

Defaults: Israel (${Object.values(ISRAEL_BBOX).join(',')}), land cover at 30 m (--step 3: 3 source pixels per side become one).
--forest-loss turns the trees lost since 2021 into shrub, from the mask forest-loss.sh writes.
Safe to run again: tiles are replaced by key. Reads the public Copernicus and ESA buckets, so it needs internet.`;

function parseBbox(text: string | undefined): Bbox {
  if (!text) return ISRAEL_BBOX;
  const [west, south, east, north] = text.split(',').map(Number);
  if ([west, south, east, north].some((n) => n === undefined || Number.isNaN(n)))
    throw new Error(`Bad --bbox "${text}"`);
  return { west: west ?? 0, south: south ?? 0, east: east ?? 0, north: north ?? 0 };
}

const args = process.argv.slice(2);
const flag = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);

if (args.includes('--help')) {
  console.log(USAGE);
} else {
  const bbox = parseBbox(flag('--bbox'));
  const step = Number(flag('--step') ?? 3);
  const mask = flag('--forest-loss');
  const cover = worldCover({ keepBlocks: true });
  const landCover = mask ? withForestLoss(cover, await fileSource(path.resolve(mask))) : cover;
  const { db, close } = createDb(process.env.DATABASE_URL ?? LOCAL_DATABASE_URL);
  try {
    const started = Date.now();
    const total = await importTerrain(
      db,
      { dem: copernicusDem({ keepBlocks: true }), landCover },
      {
        bbox,
        step,
        onTile: (tile, written) =>
          written % 25 === 0 && console.log(`${written} tiles (${tile.layer} ${tile.tileKey})`),
      },
    );
    console.log(
      `Done: ${total} tiles in ${Math.round((Date.now() - started) / 1000)} s.\n${TERRAIN_ATTRIBUTION.dem}\n${TERRAIN_ATTRIBUTION.landCover}${mask ? `\n${TERRAIN_ATTRIBUTION.forestLoss}` : ''}`,
    );
  } finally {
    await close();
  }
}
