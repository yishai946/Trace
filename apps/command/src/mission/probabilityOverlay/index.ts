import { distanceMeters, hexCenter, hexCorners, hexRegionRings } from '@trace/geo';
import type { MapContainment, MapProbability } from '@trace/map';
import type { ProbabilityMap } from '@trace/schemas';

/**
 * The probability map as the map draws it (UC-C23). The color follows the square root of a cell's probability against
 * the hottest cell's, so the cooler cells stay visible and the heat still falls off without steps. A cell whose center
 * is past the book's 95% radius is in the 20% the map adds, and is marked as our own estimate (decision 107).
 */
export function probabilityOverlay(map: ProbabilityMap): MapProbability {
  const { origin, cellSizeMeters: size } = map;
  const hottest = map.cells.reduce((max, cell) => Math.max(max, cell.p), 0);
  const cells = map.cells.map(({ q, r, p, weight }) => ({
    q,
    r,
    p,
    weight,
    ring: hexCorners(origin, { q, r }, size),
    heat: hottest > 0 ? Math.sqrt(p / hottest) : 0,
    estimate: distanceMeters(origin, hexCenter(origin, { q, r }, size)) > map.radius95Meters,
  }));
  const containment = map.containment.flatMap((line): MapContainment[] =>
    line.minProbability === null ? [] : [{ level: line.level, rings: containmentRings(map, line.minProbability) }],
  );
  return { cells, containment };
}

/** The outline of the cells with at least `minProbability`, as closed rings: every piece and every hole. */
export function containmentRings(map: ProbabilityMap, minProbability: number) {
  const inside = map.cells.filter((cell) => cell.p >= minProbability);
  return hexRegionRings(map.origin, inside, map.cellSizeMeters);
}
