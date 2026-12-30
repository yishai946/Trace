import { areaSquareMeters, clipPolygon, mergePolygons, type LngLatPolygon } from '@trace/geo';
import type { AreaSplitArea } from '@trace/schemas';

/** The area two neighbours make: what they hold adds up, and it keeps the place of the one worth searching first. */
export function joinedArea(one: AreaSplitArea, two: AreaSplitArea, polygon: AreaSplitArea['polygon']): AreaSplitArea {
  const first = one.priority <= two.priority ? one : two;
  const squareKm = one.squareKm + two.squareKm;
  const shareOf = (a: number, b: number) => (squareKm > 0 ? (a * one.squareKm + b * two.squareKm) / squareKm : 0);
  // No place: the joined area is named by the server from what it now covers.
  return {
    priority: first.priority,
    polygon,
    squareKm: Math.round(squareKm * 1000) / 1000,
    poa: Math.min(1, one.poa + two.poa),
    minutes: one.minutes + two.minutes,
    bearingDegrees: first.bearingDegrees,
    distanceMeters: first.distanceMeters,
    steepShare: Math.round(shareOf(one.steepShare, two.steepShare) * 100) / 100,
    unmappedShare: Math.ceil(shareOf(one.unmappedShare, two.unmappedShare) * 100) / 100,
    oversized: one.oversized || two.oversized,
  };
}

const byPriority = (a: AreaSplitArea, b: AreaSplitArea) => a.priority - b.priority;

/** Joins the chosen areas into one, one neighbour at a time; null when they do not all touch. */
export function mergeAreas(areas: readonly AreaSplitArea[], priorities: readonly number[]): AreaSplitArea[] | null {
  const chosen = areas.filter((area) => priorities.includes(area.priority));
  const [first, ...rest] = chosen.sort(byPriority);
  if (!first || rest.length === 0) return null;
  let joined = first;
  let waiting = rest;
  while (waiting.length > 0) {
    const next = waiting
      .map((area) => ({ area, polygon: mergePolygons(joined.polygon, area.polygon) }))
      .find((candidate) => candidate.polygon);
    if (!next?.polygon) return null;
    joined = joinedArea(joined, next.area, next.polygon);
    waiting = waiting.filter((area) => area !== next.area);
  }
  return [...areas.filter((area) => !chosen.includes(area)), joined].sort(byPriority);
}

/** An area cut down or grown to `polygon`: its size, probability and time follow the share of the ground it now holds. */
function reshaped(area: AreaSplitArea, polygon: LngLatPolygon): AreaSplitArea {
  const squareKm = areaSquareMeters(polygon) / 1_000_000;
  const share = area.squareKm > 0 ? squareKm / area.squareKm : 1;
  return {
    ...area,
    // The place was of the old border; the server names the new one.
    place: undefined,
    polygon,
    squareKm: Math.round(squareKm * 1000) / 1000,
    poa: Math.min(1, area.poa * share),
    minutes: Math.round(area.minutes * share),
  };
}

/**
 * The areas after the border of one was moved to `polygon`. The new area does not reach into ground an existing area
 * holds (`blocked`), and the other proposed areas give way to it where it grew: no two overlap. An area that nothing is
 * left of is dropped. What an area holds is scaled by its new share of ground, which is an estimate.
 */
export function reshapeArea(
  areas: readonly AreaSplitArea[],
  priority: number,
  polygon: LngLatPolygon,
  blocked: readonly LngLatPolygon[],
): AreaSplitArea[] {
  const edited = blocked.reduce<LngLatPolygon | null>((rest, cut) => (rest ? clipPolygon(rest, cut) : null), polygon);
  const target = areas.find((area) => area.priority === priority);
  if (!edited || !target) return [...areas];
  return areas.flatMap((area) => {
    if (area === target) return [reshaped(area, edited)];
    const left = clipPolygon(area.polygon, edited);
    return left ? [reshaped(area, left)] : [];
  });
}
