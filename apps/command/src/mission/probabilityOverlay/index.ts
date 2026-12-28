import { cellKey, distanceMeters, hexCenter, hexCorners, hexRegionRings, smoothHexRegion } from '@trace/geo';
import type { MapContainment, MapProbability } from '@trace/map';
import type { ProbabilityMap } from '@trace/schemas';
import { probabilityPatches } from './patches';

/** The heat a cell reaches at the smallest cell of each Containment area: the colors the legend's priorities name. */
const HEAT_AT_LEVEL: Record<number, number> = { 0.25: 1, 0.5: 0.8, 0.75: 0.55, 0.95: 0.3 };
/** Below the 95% area the heat falls to nothing over this factor of probability. */
const FADE_FACTOR = 10;

/**
 * The heat of a cell, 0 to 1, from where its probability stands against the Containment areas: the smallest cell of
 * the 25% area is as hot as the hottest, the 50, 75 and 95% areas step down from there, and between them the heat falls
 * smoothly with the logarithm of the probability. A map with no area to measure by falls back to the square root of
 * the share of the hottest cell.
 */
function heatScale(map: ProbabilityMap, hottest: number): (p: number) => number {
  const stops = map.containment.flatMap((line) => {
    const heat = HEAT_AT_LEVEL[line.level];
    return line.minProbability !== null && line.minProbability > 0 && heat !== undefined
      ? [{ p: line.minProbability, heat }]
      : [];
  });
  stops.sort((a, b) => b.p - a.p);
  const last = stops.at(-1);
  if (!last) return (p) => (hottest > 0 ? Math.sqrt(p / hottest) : 0);
  const steps = [...stops, { p: last.p / FADE_FACTOR, heat: 0 }];
  return (p) => {
    const first = steps[0];
    if (!first || p >= first.p) return 1;
    const index = steps.findIndex((step) => p >= step.p);
    const lower = steps[index];
    const upper = steps[index - 1];
    if (index < 0 || !lower || !upper) return 0;
    const share = (Math.log(p) - Math.log(lower.p)) / (Math.log(upper.p) - Math.log(lower.p));
    return lower.heat + share * (upper.heat - lower.heat);
  };
}

/**
 * The probability map as the map draws it (UC-C23). The color follows the Containment areas, so that what the legend
 * calls very high, high and medium is what the map shows even when one cell near the last known point holds many
 * times the others'. A cell whose center is past the book's 95% radius is in the 20% the map adds, and is marked as
 * our own estimate (decision 107).
 */
export function probabilityOverlay(map: ProbabilityMap): MapProbability {
  const { origin, cellSizeMeters: size } = map;
  const hottest = map.cells.reduce((max, cell) => Math.max(max, cell.p), 0);
  const heatOf = heatScale(map, hottest);
  const { patchOf, patches } = probabilityPatches(map);
  const cells = map.cells.map(({ q, r, p, weight }) => ({
    q,
    r,
    p,
    weight,
    patch: patchOf.get(cellKey({ q, r })) ?? -1,
    ring: hexCorners(origin, { q, r }, size),
    heat: heatOf(p),
    estimate: distanceMeters(origin, hexCenter(origin, { q, r }, size)) > map.radius95Meters,
  }));
  const containment = map.containment.flatMap((line): MapContainment[] =>
    line.minProbability === null ? [] : [{ level: line.level, rings: containmentRings(map, line.minProbability) }],
  );
  return { cells, containment, patches };
}

/**
 * The cells with at least `minProbability`, tidied the way the line is drawn: its small holes (a cell the terrain
 * lowered) are filled and its one- and two-cell islands left out, so the line reads as an area; the filled cells only
 * add to what the line encloses.
 */
export function containmentRegion(map: ProbabilityMap, minProbability: number) {
  return smoothHexRegion(map.cells.filter((cell) => cell.p >= minProbability));
}

/** The outline of `containmentRegion`, as closed rings. */
export function containmentRings(map: ProbabilityMap, minProbability: number) {
  return hexRegionRings(map.origin, containmentRegion(map, minProbability), map.cellSizeMeters);
}
