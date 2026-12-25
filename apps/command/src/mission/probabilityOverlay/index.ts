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
  const containment = map.containment.flatMap((line): MapContainment[] => {
    const { minProbability } = line;
    if (minProbability === null) return [];
    const inside = map.cells.filter((cell) => cell.p >= minProbability);
    return [{ level: line.level, rings: hexRegionRings(origin, inside, size) }];
  });
  return { cells, containment };
}
