import type { GeoBbox } from '@trace/geo';
import type { Db } from '../../db';
import { terrainOsmChunks } from '../../db/schema';
import { osmChunksOf, type OsmChunk } from './terrain.chunks';
import type { OsmFeature } from './terrain.osm';
import { writeOsmFeatures } from './terrain.osmWrite';
import { assertRoomForTerrain } from './terrain.room';

/** This many blocks failing one after another means the servers are down or refusing: the rest wait for the retry. */
const MAX_FAILURES_IN_A_ROW = 5;
/** After a failed block the next request waits this many pauses: a busy server answers 429 or 504 to a quick one. */
const PAUSES_AFTER_FAILURE = 15;

export interface OsmLoad {
  fetch: (box: GeoBbox) => Promise<OsmFeature[]>;
  /** Between two requests, to stay within the public servers' fair use. */
  pauseMs: number;
  maxDatabaseBytes?: number | undefined;
}

async function missingChunks(db: Db, box: GeoBbox): Promise<OsmChunk[]> {
  const done = new Set((await db.select({ key: terrainOsmChunks.key }).from(terrainOsmChunks)).map((c) => c.key));
  return osmChunksOf(box).filter((chunk) => !done.has(chunk.key));
}

/** The features of a block, or why no server gave them. */
async function fetchChunk(load: OsmLoad, chunk: OsmChunk): Promise<{ features: OsmFeature[] } | { error: unknown }> {
  try {
    return { features: await load.fetch(chunk.box) };
  } catch (error) {
    return { error };
  }
}

/**
 * Loads the OpenStreetMap blocks of `box` that are not stored yet. A block no server gives does not stop the others, so
 * each attempt leaves less to load; it throws at the end so the failed ones are tried again.
 */
export async function loadOsm(db: Db, box: GeoBbox, load: OsmLoad): Promise<void> {
  const failures: unknown[] = [];
  let inARow = 0;
  for (const [index, chunk] of (await missingChunks(db, box)).entries()) {
    const pause = load.pauseMs * (inARow > 0 ? PAUSES_AFTER_FAILURE : 1);
    if (index > 0 && pause > 0) await new Promise((resolve) => setTimeout(resolve, pause));
    await assertRoomForTerrain(db, load.maxDatabaseBytes);
    const answer = await fetchChunk(load, chunk);
    if ('error' in answer) {
      failures.push(answer.error);
      inARow += 1;
      if (inARow >= MAX_FAILURES_IN_A_ROW) break;
      continue;
    }
    inARow = 0;
    await writeOsmFeatures(db, answer.features);
    await db.insert(terrainOsmChunks).values({ key: chunk.key }).onConflictDoNothing();
  }
  if (failures.length > 0) {
    const last = failures.at(-1);
    const reason = last instanceof Error ? last.message : String(last);
    throw new Error(`${failures.length} OpenStreetMap blocks failed, the last one: ${reason}`);
  }
}
