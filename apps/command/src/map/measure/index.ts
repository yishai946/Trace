import { distanceMeters, routeLengthMeters, type LngLat } from '@trace/geo';

/** "125 מ׳" under a kilometer, "1.25 ק״מ" from there. */
export function formatLength(meters: number): string {
  return meters >= 1000 ? `${(meters / 1000).toFixed(2)} ק״מ` : `${Math.round(meters)} מ׳`;
}

/** The length of a measured line: all of it, and its last leg. */
export function measureLine(points: readonly LngLat[]): { total: number; last: number } {
  const lastPoint = points[points.length - 1];
  const before = points[points.length - 2];
  return { total: routeLengthMeters(points), last: lastPoint && before ? distanceMeters(before, lastPoint) : 0 };
}

/** The points a measuring line has committed: while drawing, its last point is only the pointer's position. */
export function committedPoints(points: LngLat[], finished: boolean): LngLat[] {
  return finished ? points : points.slice(0, -1);
}

/** Each leg of a measured line: its midpoint (where its label sits) and its length. */
export function measureSegments(points: readonly LngLat[]): { at: LngLat; meters: number }[] {
  return points.slice(1).map((end, i) => {
    const start = points[i] ?? end;
    return { at: [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2], meters: distanceMeters(start, end) };
  });
}
