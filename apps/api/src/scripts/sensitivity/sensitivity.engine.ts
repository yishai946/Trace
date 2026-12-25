import { weightsOfFeatures, coverOf, samplesOf, slopeOf } from '../../modules/probability/features';
import { computeProbability } from '../../modules/probability/probability.compute';
import { cellPod, hexCenter, probabilityCellArea, updateForCoverage, type LngLat } from '@trace/geo';
import type { CellFeatures } from '@trace/domain';
import type { Scenario } from './sensitivity.landscape';
import { sweepOf, type Tuning } from './sensitivity.tuning';

/** Stages add to each other: the book and terrain, then the commander's clues, then what the searchers covered. */
export type Stage = 'base' | 'clues' | 'search';

/** A finished map: each cell's probability and where it lies, meters east and north of the last known point. */
export interface MapSnapshot {
  keys: string[];
  probabilities: number[];
  x: number[];
  y: number[];
  /** What is outside the cells. */
  rowProbability: number;
  /** The book's 25, 50, 75 and 95% radii in meters, which the zones are cut by. */
  radiiMeters: [number, number, number, number];
}

const METERS_PER_DEGREE = (6_371_008.8 * Math.PI) / 180;

function toLocal(origin: LngLat, [lng, lat]: LngLat): { x: number; y: number } {
  return {
    x: (lng - origin[0]) * Math.cos((origin[1] * Math.PI) / 180) * METERS_PER_DEGREE,
    y: (lat - origin[1]) * METERS_PER_DEGREE,
  };
}

function toLngLat(origin: LngLat, x: number, y: number): LngLat {
  return [
    origin[0] + x / (Math.cos((origin[1] * Math.PI) / 180) * METERS_PER_DEGREE),
    origin[1] + y / METERS_PER_DEGREE,
  ];
}

/**
 * What the made-up landscape says about a cell, the way `cellFeaturesAtPoints` reads it from the database: distances
 * and sea at the middle, cover and slope from the middle and six points around it. The landscape does not change
 * between runs, so a cell is read once.
 */
function featuresReader(scenario: Scenario) {
  const cache = new Map<string, CellFeatures>();
  return (point: { lon: number; lat: number }, cellRadiusMeters: number): CellFeatures => {
    const key = `${point.lon},${point.lat},${cellRadiusMeters}`;
    const known = cache.get(key);
    if (known) return known;
    const spots = samplesOf(point, cellRadiusMeters).map((sample) => {
      const { x, y } = toLocal(scenario.lkp, [sample.lon, sample.lat]);
      return scenario.landscape(x, y);
    });
    const [middle] = spots;
    const terrain = spots.map((spot) => ({
      elevationM: null,
      slopeDeg: spot.slopeDeg === null ? null : Math.round(spot.slopeDeg),
      landCover: spot.landCover,
    }));
    const features: CellFeatures = {
      distances: middle?.distances ?? null,
      inSea: middle?.inSea ?? null,
      landCover: coverOf(terrain),
      slope: slopeOf(terrain),
    };
    cache.set(key, features);
    return features;
  };
}

const readers = new Map<string, ReturnType<typeof featuresReader>>();

function readerOf(scenario: Scenario) {
  const known = readers.get(scenario.id);
  if (known) return known;
  const created = featuresReader(scenario);
  readers.set(scenario.id, created);
  return created;
}

/** The map of a scenario under a tuning, up to a stage, by the same calculation the API runs. */
export async function mapAt(scenario: Scenario, tuning: Tuning, stage: Stage): Promise<MapSnapshot> {
  const read = readerOf(scenario);
  const computed = await computeProbability({
    origin: scenario.lkp,
    categoryId: scenario.categoryId,
    terrainType: scenario.terrainType,
    clues:
      stage === 'base'
        ? []
        : scenario.clues.map((clue, index) => ({
            id: `clue-${index}`,
            source: clue.source,
            position: toLngLat(scenario.lkp, clue.x, clue.y),
          })),
    tuning: {
      reachMargin: tuning.reachMargin,
      minPower: tuning.minPower,
      clueStrengths: tuning.clues,
      maxCluesMass: tuning.maxCluesMass,
    },
    terrainOf: async (points, cellRadiusMeters) => {
      const { cellWeights, weights, layers } = weightsOfFeatures(
        scenario.categoryId,
        points.map((point) => read(point, cellRadiusMeters)),
        { parameters: tuning.terrain },
      );
      return { cellWeights, weights, layers };
    },
  });
  if (!computed) throw new Error(`The book has no distance table for ${scenario.categoryId}`);
  const centers = computed.cells.map(({ cell }) => hexCenter(scenario.lkp, cell, computed.cellSizeMeters));
  const local = centers.map((center) => toLocal(scenario.lkp, center));
  let probabilities = computed.cells.map(({ p }) => p);
  let rowProbability = computed.rowProbability;
  if (stage === 'search') {
    const area = probabilityCellArea(computed.cellSizeMeters);
    const pods = local.map(({ x, y }) =>
      cellPod({
        areaSquareMeters: area,
        sweepWidthMeters: sweepOf(tuning, scenario.landscape(x, y).landCover),
        coveredAreaPerSearcher: scenario.searched(x, y).map((share) => share * area),
        stripWidthMeters: tuning.stripWidthMeters,
      }),
    );
    ({ probabilities, rowProbability } = updateForCoverage(probabilities, pods, rowProbability));
  }
  const { table } = computed;
  return {
    keys: computed.cells.map(({ cell }) => `${cell.q},${cell.r}`),
    probabilities,
    x: local.map(({ x }) => x),
    y: local.map(({ y }) => y),
    rowProbability,
    radiiMeters: [(table.p25 ?? 0) * 1000, (table.p50 ?? 0) * 1000, (table.p75 ?? 0) * 1000, (table.p95 ?? 0) * 1000],
  };
}
