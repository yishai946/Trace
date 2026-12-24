import { boundsOf, isInsidePolygon } from '../geometry';
import type { LngLat, Polygon } from '../types';

/**
 * The one point a polygon's name stands on: the middle of its frame, or, when that is outside the polygon, the middle
 * of the widest stretch of the polygon on the same line.
 */
export function labelPoint(polygon: Polygon): LngLat {
  const [west, south, east, north] = boundsOf(polygon);
  const middle: LngLat = [(west + east) / 2, (south + north) / 2];
  if (isInsidePolygon(middle, polygon)) return middle;
  const y = middle[1];
  const crossings = polygon.coordinates
    .flatMap((ring) =>
      ring.flatMap(([x1 = 0, y1 = 0], i) => {
        const [x2 = x1, y2 = y1] = ring[i + 1] ?? [];
        return y1 > y !== y2 > y ? [x1 + ((y - y1) / (y2 - y1)) * (x2 - x1)] : [];
      }),
    )
    .sort((a, b) => a - b);
  let best = { width: 0, x: middle[0] };
  for (let i = 0; i + 1 < crossings.length; i += 2) {
    const [from = 0, to = 0] = crossings.slice(i, i + 2);
    if (to - from > best.width) best = { width: to - from, x: (from + to) / 2 };
  }
  return [best.x, y];
}
