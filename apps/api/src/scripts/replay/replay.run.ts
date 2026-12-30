import { reachSince } from '@trace/domain';
import {
  cellKey,
  distanceMeters,
  hexCenter,
  hexOfPointAtSize,
  NIGHT_SWEEP_WIDTH_FACTOR,
  probabilityCellArea,
  probabilityOfDetection,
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

export const MODELS = ['trace', 'rings', 'nearest'] as const;
export type Model = (typeof MODELS)[number];

export interface GridCell extends SearchCell {
  cell: HexCell;
  center: LngLat;
}

export interface Ground {
  cells: GridCell[];
  origin: LngLat;
  sizeMeters: number;
  /** The probability of each cell at an hour, before what was searched. */
  mapAt: (model: Model, hour: number) => Promise<Map<string, number>>;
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
  const mapAt = async (model: Model, hour: number) => {
    const reach = reachSince({ categoryId: scenario.CATEGORY, mobility: null, elapsedMs: hour * 3_600_000 });
    const meters = Math.min(reach?.meters ?? Infinity, full.rangeRadiusMeters * 2);
    const key = `${model} ${Math.round(meters)}`;
    let map = cache.get(key);
    if (!map) {
      const computed = await computeProbability({ ...base, reach, ...(model === 'trace' ? { terrainOf } : {}) });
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

const searchersAt = (hour: number) => scenario.FORCE.filter((f) => hour >= f.from).at(-1)?.searchers ?? 0;
const sweepFactorAt = (hour: number) =>
  hour >= scenario.NIGHT.from && hour < scenario.NIGHT.to ? NIGHT_SWEEP_WIDTH_FACTOR : 1;

/** The search of one model hour by hour. It never sees where the child was. */
export async function runSearch(ground: Ground, model: Model, force: number, snapshotHours: number[]): Promise<Run> {
  const effort: Effort = newEffort();
  const run: Run = { steps: [], snapshots: [] };
  const byDistance = (cell: SearchCell, coverage: number) => {
    const found = cell as GridCell;
    return coverage >= 0.99 * sweepFactorAt(0) ? 0 : 1 / (1 + distanceMeters(ground.origin, found.center));
  };
  const first = scenario.FORCE[0].from;
  for (let hour = first; hour < scenario.END_HOUR; hour += scenario.STEP_HOURS) {
    const map = await ground.mapAt(model === 'nearest' ? 'trace' : model, hour);
    const meters = searchersAt(hour) * force * SEARCH_SPEED_METERS_PER_MINUTE * 60 * scenario.STEP_HOURS;
    const score =
      model === 'nearest' ? byDistance : (c: SearchCell, done: number) => remaining(map.get(c.key) ?? 0, done);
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

export interface Score {
  /** When the child's cell was first walked with the child there; null when it never was. */
  reachedHour: number | null;
  searchedKm2: number | null;
  /** The chance the child had been detected by each hour asked for. */
  detected: number[];
  /** When that chance passed one half. */
  halfHour: number | null;
}

/** Scores a run against one find point and arrival time: only coverage walked after the child got there counts. */
export function scoreRun(ground: Ground, run: Run, point: LngLat, arrival: number, hours: number[]): Score {
  const key = cellKey(hexOfPointAtSize(ground.origin, point, ground.sizeMeters));
  let before = 0;
  let after = 0;
  const score: Score = { reachedHour: null, searchedKm2: null, detected: [], halfHour: null };
  const series: { hour: number; chance: number }[] = [];
  for (const step of run.steps) {
    const coverage = step.coverage.get(key) ?? 0;
    if (step.hour <= arrival) before = coverage;
    else after = coverage - before;
    const chance = probabilityOfDetection(after);
    series.push({ hour: step.hour, chance });
    if (step.hour > arrival && step.touched.has(key) && score.reachedHour === null) {
      score.reachedHour = step.hour;
      score.searchedKm2 = step.searchedKm2;
    }
    if (chance >= 0.5) score.halfHour ??= step.hour;
  }
  score.detected = hours.map((h) => series.filter((s) => s.hour <= h + 1e-6).at(-1)?.chance ?? 0);
  return score;
}
