import { isStaleArea } from '@trace/domain';
import { cellsInside, hexCenter } from '@trace/geo';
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

/**
 * The areas that lost much of their probability while free ground of the same size now holds far more (the thresholds
 * are in `STALE_AREA`). Completed areas are a record and are never counted. Searching does not count against an area:
 * the map is read as it was calculated, before coverage.
 */
export function staleAreas(
  polygons: readonly MissionPolygon[],
  map: ProbabilityMap | null | undefined,
): Map<string, StaleArea> {
  const stale = new Map<string, StaleArea>();
  if (!map || polygons.every((polygon) => polygon.poaAtCreation == null)) return stale;
  const cells = map.cells.map((cell) => ({
    point: hexCenter(map.origin, cell, map.cellSizeMeters),
    p: cell.p,
    pInitial: cell.pInitial,
  }));
  const inside = new Map(polygons.map((polygon) => [polygon.id, cellsInside(polygon.geometry, cells)]));
  const taken = new Set([...inside.values()].flat());
  /** The free cells from the most probable down. */
  const free = cells.filter((cell) => !taken.has(cell)).sort((a, b) => b.p - a.p);
  for (const polygon of polygons) {
    const atCreation = polygon.poaAtCreation;
    if (atCreation == null || polygon.status === 'completed') continue;
    const own = inside.get(polygon.id) ?? [];
    const now = own.reduce((sum, cell) => sum + cell.pInitial, 0);
    const bestFree = free.slice(0, own.length).reduce((sum, cell) => sum + cell.p, 0);
    if (!isStaleArea({ atCreation, now, bestFree })) continue;
    const replaceable = polygon.status === 'unassigned' && polygon.activeSearchers === 0 && !polygon.coverage;
    stale.set(polygon.id, { atCreation, now, replaceable });
  }
  return stale;
}

const NONE = new Map<string, StaleArea>();

export function useStaleAreas(
  missionId: string | undefined,
  polygons: readonly MissionPolygon[] | undefined,
): Map<string, StaleArea> {
  const { data } = useProbability(missionId);
  const map = data?.map;
  return useMemo(() => (polygons && map ? staleAreas(polygons, map) : NONE), [polygons, map]);
}
