import { reachSince } from '@trace/domain';
import {
  cellKey,
  distanceMeters,
  hexCenter,
  NIGHT_SWEEP_WIDTH_FACTOR,
  probabilityCellArea,
  SEARCH_SPEED_METERS_PER_MINUTE,
  sweepWidthMeters,
  type HexCell,
  type LngLat,
} from '@trace/geo';
import type { Db } from '../../db';
import { computeProbability, type CellTerrain } from '../../modules/probability/probability.compute';
import { featureWeightsOf } from '../../modules/probability/probability.terrain';
import { terrainAtPoints } from '../../modules/terrain';
import * as scenario from './replay.scenario';
import { newEffort, remaining, search, type Effort, type SearchCell } from './replay.search';

/** The `PerMinute` orders were added after the first run: probability per meter walked, as the area split ranks. */
export const CELL_MODELS = ['trace', 'rings', 'nearest', 'tracePerMinute', 'ringsPerMinute', 'nearestOnce'] as const;
/** The orders of the smart area split (`replay.split`), and all of them. */
export const MODELS = [...CELL_MODELS, 'split', 'splitRings'] as const;
export type Model = (typeof MODELS)[number];

export type MapSource = 'trace' | 'rings';

export interface GridCell extends SearchCell {
  cell: HexCell;
  center: LngLat;
}

export interface Ground {
  cells: GridCell[];
  origin: LngLat;
  sizeMeters: number;
  /** The probability of each cell at an hour, before what was searched. */
  mapAt: (source: MapSource, hour: number) => Promise<Map<string, number>>;
}

/** The grid of the case and, on demand, its map at each hour: the engine of Command with the time limit. */
export async function groundOf(db: Db): Promise<Ground> {
  const base = { origin: scenario.LKP, categoryId: scenario.CATEGORY, terrainType: scenario.TERRAIN_TYPE };
  let terrain: Promise<CellTerrain> | null = null;
  const terrainOf = (points: { lon: number; lat: number }[], radius: number) =>
    (terrain ??= featureWeightsOf(db, scenario.CATEGORY, points, radius));
  const full = await computeProbability({ ...base, terrainOf });
  if (!full) throw new Error('No distance table for the category');
  const size = full.cellSizeMeters;
  const centers = full.cells.map(({ cell }) => hexCenter(scenario.LKP, cell, size));
  const ground = await terrainAtPoints(db, centers);
  const cells = full.cells.map(({ cell }, i): GridCell => {
    const found = ground[i];
    return {
      key: cellKey(cell),
      cell,
      center: centers[i] ?? scenario.LKP,
      areaSquareMeters: probabilityCellArea(size),
      sweepMeters: sweepWidthMeters(found?.landCover ?? null),
    };
  });
  const cache = new Map<string, Map<string, number>>();
  const mapAt = async (source: MapSource, hour: number) => {
    const reach = reachSince({ categoryId: scenario.CATEGORY, mobility: null, elapsedMs: hour * 3_600_000 });
    const meters = Math.min(reach?.meters ?? Infinity, full.rangeRadiusMeters * 2);
    const key = `${source} ${Math.round(meters)}`;
    let map = cache.get(key);
    if (!map) {
      const computed = await computeProbability({ ...base, reach, ...(source === 'trace' ? { terrainOf } : {}) });
      map = new Map(computed?.cells.map(({ cell, p }) => [cellKey(cell), p]));
      cache.set(key, map);
    }
    return map;
  };
  return { cells, origin: scenario.LKP, sizeMeters: size, mapAt };
}

export interface Snapshot {
  hour: number;
  map: Map<string, number>;
  coverage: Map<string, number>;
}

export interface Run {
  /** Per step: the hour at its end, the cells walked in it, and the ground walked so far, km². */
  steps: { hour: number; touched: Set<string>; coverage: Map<string, number>; searchedKm2: number }[];
  snapshots: Snapshot[];
}

export const searchersAt = (hour: number) => scenario.FORCE.filter((f) => hour >= f.from).at(-1)?.searchers ?? 0;
export const sweepFactorAt = (hour: number) =>
  hour >= scenario.NIGHT.from && hour < scenario.NIGHT.to ? NIGHT_SWEEP_WIDTH_FACTOR : 1;

/** The search of one model hour by hour. It never sees where the child was. */
export async function runSearch(ground: Ground, model: Model, force: number, snapshotHours: number[]): Promise<Run> {
  const effort: Effort = newEffort();
  const run: Run = { steps: [], snapshots: [] };
  // Nearest first leaves a cell for good once it has a full day pass of coverage; the other orders may come back.
  const byDistance = (cell: GridCell, coverage: number) =>
    coverage >= 0.99 ? 0 : 1 / (1 + distanceMeters(ground.origin, cell.center));
  // Added with the area split, which walks ground once: nearest first that also never repeats a cell.
  const byDistanceOnce = (cell: GridCell, coverage: number) => (coverage > 0 ? 0 : byDistance(cell, 0));
  const circle = model === 'nearest' ? byDistance : model === 'nearestOnce' ? byDistanceOnce : null;
  const source = model === 'rings' || model === 'ringsPerMinute' ? 'rings' : 'trace';
  const perMeter = model === 'tracePerMinute' || model === 'ringsPerMinute';
  const first = scenario.FORCE[0].from;
  for (let hour = first; hour < scenario.END_HOUR; hour += scenario.STEP_HOURS) {
    const map = await ground.mapAt(source, hour);
    const meters = searchersAt(hour) * force * SEARCH_SPEED_METERS_PER_MINUTE * 60 * scenario.STEP_HOURS;
    const byMap = (c: GridCell, done: number) => remaining(map.get(c.key) ?? 0, done) * (perMeter ? c.sweepMeters : 1);
    const score = circle ?? byMap;
    const touched = search(effort, ground.cells, score, meters, sweepFactorAt(hour));
    const end = hour + scenario.STEP_HOURS;
    const area = ground.cells[0]?.areaSquareMeters ?? 0;
    run.steps.push({
      hour: end,
      touched,
      coverage: new Map(effort.coverage),
      searchedKm2: (effort.coverage.size * area) / 1e6,
    });
    const wanted = snapshotHours.find((h) => h > hour && h <= end);
    if (wanted !== undefined) run.snapshots.push({ hour: wanted, map, coverage: new Map(effort.coverage) });
  }
  return run;
}
