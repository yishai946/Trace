import { containmentOf } from '../../modules/probability/probability.compute';
import {
  distanceMeters,
  isInsidePolygon,
  probabilityOfDetection,
  SEARCH_SPEED_METERS_PER_MINUTE,
  updateForCoverage,
  type LngLatPolygon,
} from '@trace/geo';
import type { Db } from '../../db';
import { buildingPoints, groundLines, terrainOfCells } from '../../modules/areaSplit/areaSplit.load';
import { proposeAreas, type ProposalCell } from '../../modules/areaSplit/areaSplit.propose';
import { waveSizeOf } from '../../modules/areaSplit/areaSplit.wave';
import { searchersAt, sweepFactorAt, type Ground, type MapSource, type Run } from './replay.run';
import * as scenario from './replay.scenario';
import { newEffort } from './replay.search';
import { walkArea, type Team } from './replay.walk';

/** The levels the commander goes through: the product's default, then wider when nothing is left to propose. */
const LEVELS = [0.75, 0.95] as const;
/** The default of the request (`AreaSplitRequest`). */
const AREA_MINUTES = 180;
const BOX = [34.47, 31.61, 34.67, 31.79] satisfies [number, number, number, number];

async function splitter(db: Db, ground: Ground) {
  const [west, south, east, north] = BOX;
  const [terrain, lines, buildings] = await Promise.all([
    terrainOfCells(
      db,
      { origin: ground.origin, size: ground.sizeMeters, loaded: { west, south, east, north } },
      ground.cells.map((c) => ({ ...c.cell, p: 0 })),
    ),
    groundLines(db, BOX),
    buildingPoints(db, BOX),
  ]);
  return (cells: ProposalCell[], held: LngLatPolygon[], searchers: number) =>
    proposeAreas({
      origin: ground.origin,
      cellSizeMeters: ground.sizeMeters,
      cells: cells.map((c) => ({ ...terrain.find((t) => t.q === c.q && t.r === c.r), ...c })),
      lines,
      buildings,
      held,
      waveSize: waveSizeOf({ searchers, freeAreas: 0 }, 0),
      maxMinutes: AREA_MINUTES,
      inAreasCells: 0,
    }).areas.map((area) => area.polygon);
}

/**
 * The search with the smart area split: a wave of areas sized for the searchers there, one searcher to an area, and a
 * new wave when the last one is used up. A searched area stays on the map, so it is not proposed again, until nothing
 * is left in the widest level and the commander starts over.
 */
export async function runSplitSearch(db: Db, ground: Ground, source: MapSource, force: number) {
  const propose = await splitter(db, ground);
  const effort = newEffort();
  const run: Run = { steps: [], snapshots: [] };
  const waves: { hour: number; areas: number; level: number }[] = [];
  const teams: Team[] = [];
  let queue: LngLatPolygon[] = [];
  let held: LngLatPolygon[] = [];

  const nextWave = async (hour: number) => {
    const map = await ground.mapAt(source, hour);
    const initial = ground.cells.map((c) => map.get(c.key) ?? 0);
    const row = Math.max(0, 1 - initial.reduce((a, b) => a + b, 0));
    const pods = ground.cells.map((c) => probabilityOfDetection(effort.coverage.get(c.key) ?? 0));
    const now = updateForCoverage(initial, pods, row).probabilities;
    const lines = containmentOf(now.map((p) => ({ p })));
    for (const startOver of [false, true]) {
      if (startOver) held = [];
      for (const level of LEVELS) {
        const least = lines.find((line) => line.level === level)?.minProbability ?? 0;
        const free = ground.cells.flatMap((c, i) => {
          const p = now[i] ?? 0;
          const taken = held.some((area) => isInsidePolygon(c.center, area));
          return p > 0 && p >= least && !taken ? [{ ...c.cell, p } as ProposalCell] : [];
        });
        const areas = free.length > 0 ? propose(free, held, searchersAt(hour) * force) : [];
        if (areas.length === 0) continue;
        waves.push({ hour, areas: areas.length, level });
        return areas;
      }
    }
    return [];
  };

  for (let hour = scenario.FORCE[0].from; hour < scenario.END_HOUR; hour += scenario.STEP_HOURS) {
    const count = searchersAt(hour) * force;
    while (teams.length < count) teams.push({ cells: [], effort: newEffort() });
    const touched = new Set<string>();
    for (const team of teams) {
      let meters = SEARCH_SPEED_METERS_PER_MINUTE * 60 * scenario.STEP_HOURS;
      // An area that ends inside the step leaves the rest of the walk for the next one, a few times at most.
      for (let turn = 0; turn < 4 && meters > 1e-6; turn++) {
        if (team.cells.length === 0) {
          if (queue.length === 0) queue = await nextWave(hour);
          const area = queue.shift();
          if (!area) break;
          held.push(area);
          // Walked from the side nearest the last known point.
          team.cells = ground.cells
            .filter((c) => c.sweepMeters > 0 && isInsidePolygon(c.center, area))
            .sort((a, b) => distanceMeters(ground.origin, a.center) - distanceMeters(ground.origin, b.center));
          team.effort = newEffort();
        }
        meters = walkArea(team, effort, meters, sweepFactorAt(hour), touched);
      }
    }
    const area = ground.cells[0]?.areaSquareMeters ?? 0;
    run.steps.push({
      hour: hour + scenario.STEP_HOURS,
      touched,
      coverage: new Map(effort.coverage),
      searchedKm2: (effort.coverage.size * area) / 1e6,
    });
  }
  return { run, waves };
}
