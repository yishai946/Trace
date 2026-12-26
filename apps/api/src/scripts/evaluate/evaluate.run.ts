import { cellKey, distanceMeters, hexOfPointAtSize, probabilityCellArea, type LngLat } from '@trace/geo';
import type { IsraeliCase } from '@trace/schemas';
import type { Db } from '../../db';
import { computeProbability } from '../../modules/probability/probability.compute';
import { featureWeightsOf } from '../../modules/probability/probability.terrain';
import { locate, type Location, type MapGeometry } from './evaluate.metrics';
import { engineInputsOf } from './evaluate.inputs';

/** How far the case's found point may be from the cell that counts as the find: the points are known to about 1 km. */
export const TOLERANCE_METERS = 1000;

export interface ModelResult {
  exact: Location;
  /** The best ranked cell within `TOLERANCE_METERS` of the point stands for it. */
  tolerant: Location;
}

export interface CaseResult {
  id: string;
  categoryId: string;
  terrainType: string;
  distanceMeters: number;
  radius95Meters: number;
  cellSizeMeters: number;
  /** Whether the slope and land cover layers were loaded where the map is; without them the terrain weighs 1. */
  layers: { slope: boolean; landCover: boolean };
  /** The terrain weight of the cell the found point lies in (1 is neutral, above 1 raises it). */
  foundCellWeight: number | null;
  rings: ModelResult;
  map: ModelResult;
}

export type CaseOutcome = { id: string; skipped: string } | CaseResult;

const toPoint = (point: { lat: number; lon: number }): LngLat => [point.lon, point.lat];

type Computed = NonNullable<Awaited<ReturnType<typeof computeProbability>>>;

function resultOf(computed: Computed, found: LngLat, origin: LngLat): ModelResult {
  const geometry: MapGeometry = {
    origin,
    cellSizeMeters: computed.cellSizeMeters,
    cellAreaSquareMeters: probabilityCellArea(computed.cellSizeMeters),
  };
  const cells = computed.cells.map(({ cell, p }) => ({ cell, p }));
  return {
    exact: locate(cells, geometry, found),
    tolerant: locate(cells, geometry, found, TOLERANCE_METERS),
  };
}

function weightAt(computed: Computed, found: LngLat, origin: LngLat): number | null {
  const wanted = cellKey(hexOfPointAtSize(origin, found, computed.cellSizeMeters));
  return computed.cells.find((entry) => cellKey(entry.cell) === wanted)?.weight ?? null;
}

/** Runs the engine twice on a case: the rings alone (no terrain) and the whole map with the terrain weights. */
export async function evaluateCase(db: Db, item: IsraeliCase): Promise<CaseOutcome> {
  const prepared = engineInputsOf(item);
  if ('skipped' in prepared) return { id: item.id, skipped: prepared.skipped };
  const { categoryId, terrainType } = prepared.inputs;
  if (!item.lastKnownPoint || !item.foundPoint) return { id: item.id, skipped: 'no points' };
  const origin = toPoint(item.lastKnownPoint);
  const found = toPoint(item.foundPoint);
  const base = { origin, categoryId, terrainType };
  const rings = await computeProbability(base);
  const map = await computeProbability({
    ...base,
    terrainOf: (points, cellRadiusMeters) => featureWeightsOf(db, categoryId, points, cellRadiusMeters),
  });
  if (!rings || !map) return { id: item.id, skipped: 'the book has no complete distance table for the category' };
  return {
    id: item.id,
    categoryId,
    terrainType,
    distanceMeters: distanceMeters(origin, found),
    radius95Meters: rings.radius95Meters,
    cellSizeMeters: rings.cellSizeMeters,
    layers: map.terrain?.layers ?? { slope: false, landCover: false },
    foundCellWeight: weightAt(map, found, origin),
    rings: resultOf(rings, found, origin),
    map: resultOf(map, found, origin),
  };
}
