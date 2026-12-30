import { writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { createDb } from '../../db';
import { LOCAL_DATABASE_URL } from '../../env';
import { CELL_MODELS, groundOf, runSearch, type Run } from './replay.run';
import * as scenario from './replay.scenario';
import { scoreRun } from './replay.score';
import { clock, stretchTable, tables } from './replay.report';
import { snapshotsJson } from './replay.snapshots';
import { runSplitSearch } from './replay.split';
import { stretchShares } from './replay.stretch';

// Replays the search of IL-001 hour by hour (#1251); the assumptions are in docs/research/replay/README.md.
//   pnpm --filter @trace/api replay [--snapshots <file.json>]
// Needs the terrain of 34.47,31.61,34.67,31.79 in DATABASE_URL (`terrain:import`, `terrain:import-raster --bbox`).
// The tables go to stdout as Markdown; `--snapshots` writes the map at three hours as JSON, for pictures.
const { values } = parseArgs({ options: { snapshots: { type: 'string' } } });
const shots = [scenario.atClock(16), scenario.atClock(19.75), scenario.atClock(6, 1)];
const { db, close } = createDb(process.env.DATABASE_URL ?? LOCAL_DATABASE_URL);
try {
  const ground = await groundOf(db);
  console.log(`Cell size ${Math.round(ground.sizeMeters)} m, ${ground.cells.length} cells\n`);
  const runs = new Map<string, Run>();
  for (const force of [1, 0.5, 2]) {
    for (const model of CELL_MODELS) runs.set(`${model} ${force}`, await runSearch(ground, model, force, shots));
    runs.set(`split ${force}`, (await runSplitSearch(db, ground, 'trace', force)).run);
    runs.set(`splitRings ${force}`, (await runSplitSearch(db, ground, 'rings', force)).run);
  }
  const runOf = (model: string, force: number) => {
    const run = runs.get(`${model} ${force}`);
    if (!run) throw new Error('Run missing');
    return run;
  };
  console.log(
    tables((model, force, point, arrival, hours) => scoreRun(ground, runOf(model, force), point, arrival, hours)),
  );
  console.log(
    `\n### The stretch towards Nitzanim\n\n${stretchTable((model, force, hours) => stretchShares(ground, runOf(model, force), hours))}`,
  );
  const main = runs.get('trace 1')?.snapshots ?? [];
  if (values.snapshots) await writeFile(values.snapshots, snapshotsJson(ground, main, clock));
} finally {
  await close();
}
