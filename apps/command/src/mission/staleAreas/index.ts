import { isStaleArea } from '@trace/domain';
import { areaSquareMeters, cellsInside, hexCenter, probabilityCellArea } from '@trace/geo';
import type { MissionPolygon, ProbabilityMap } from '@trace/schemas';
import { useMemo } from 'react';
import { useProbability } from '../missionQueries';

/** An area that the latest probability map left behind. */
export interface StaleArea {
  /** The probability it held when it was drawn, and holds now, 0 to 1. */
  atCreation: number;
  now: number;
  /** Nobody is assigned to it and nothing of it was searched, so it can be removed without losing a record. */
  replaceable: boolean;
}

/** For each cell inside an area, when the first such area was drawn. */
function firstTaken<T>(polygons: readonly MissionPolygon[], inside: ReadonlyMap<string, T[]>): Map<T, string> {
  const since = new Map<T, string>();
  for (const polygon of polygons) {
    for (const cell of inside.get(polygon.id) ?? []) {
      const first = since.get(cell);
      if (first === undefined || polygon.createdAt < first) since.set(cell, polygon.createdAt);
    }
  }
  return since;
}

/** The worth of the best `size` cells that no area held yet when this one was drawn, or that were taken after it. */
function bestOther<T extends { worth: number }>(
  best: readonly T[],
  takenSince: ReadonlyMap<T, string>,
  drawn: string,
  size: number,
): number {
  let left = size;
  let sum = 0;
  for (const cell of best) {
    if (left === 0) break;
    const since = takenSince.get(cell);
    if (since !== undefined && since <= drawn) continue;
    sum += cell.worth;
    left -= 1;
  }
  return sum;
}

/**
 * The areas that lost much of their probability while other ground of the same size now holds far more (the thresholds
 * are in `STALE_AREA`). "Other ground" is the best cells that are free, or inside areas drawn later, so saving the
 * replacements does not hide what they replace. Completed areas are a record and are never counted. Searching does not
 * count against an area: the map is read as it was calculated, before coverage.
 */
function findStale(polygons: readonly MissionPolygon[], map: ProbabilityMap): Map<string, StaleArea> {
  const stale = new Map<string, StaleArea>();
  const cells = map.cells.map((cell) => ({
    point: hexCenter(map.origin, cell, map.cellSizeMeters),
    // What the cell is worth as other ground: never more than at first, and less once searched.
    worth: Math.min(cell.p, cell.pInitial),
    pInitial: cell.pInitial,
  }));
  const inside = new Map(polygons.map((polygon) => [polygon.id, cellsInside(polygon.geometry, cells)]));
  const takenSince = firstTaken(polygons, inside);
  const best = cells.slice().sort((a, b) => b.worth - a.worth);
  for (const polygon of polygons) {
    const atCreation = polygon.poaAtCreation;
    if (atCreation == null || polygon.status === 'completed') continue;
    const now = (inside.get(polygon.id) ?? []).reduce((sum, cell) => sum + cell.pInitial, 0);
    // By the area's size, not by the cells it holds: an area the map has moved away from holds none.
    const size = Math.max(1, Math.round(areaSquareMeters(polygon.geometry) / probabilityCellArea(map.cellSizeMeters)));
    const bestFree = bestOther(best, takenSince, polygon.createdAt, size);
    if (!isStaleArea({ atCreation, now, bestFree })) continue;
    // Coverage 0 already means a searcher walked in it; only null was never searched.
    const replaceable = polygon.status === 'unassigned' && polygon.activeSearchers === 0 && polygon.coverage === null;
    stale.set(polygon.id, { atCreation, now, replaceable });
  }
  return stale;
}

const NONE = new Map<string, StaleArea>();
/** The map, its label and the Inspector ask for the same answer: a large map is gone through once. */
const answers = new WeakMap<readonly MissionPolygon[], { map: ProbabilityMap; stale: Map<string, StaleArea> }>();

export function staleAreas(
  polygons: readonly MissionPolygon[],
  map: ProbabilityMap | null | undefined,
): Map<string, StaleArea> {
  if (!map || polygons.every((polygon) => polygon.poaAtCreation == null)) return NONE;
  const known = answers.get(polygons);
  if (known?.map === map) return known.stale;
  const stale = findStale(polygons, map);
  answers.set(polygons, { map, stale });
  return stale;
}

export function useStaleAreas(
  missionId: string | undefined,
  polygons: readonly MissionPolygon[] | undefined,
): Map<string, StaleArea> {
  const { data } = useProbability(missionId);
  const map = data?.map;
  return useMemo(() => (polygons && map ? staleAreas(polygons, map) : NONE), [polygons, map]);
}
