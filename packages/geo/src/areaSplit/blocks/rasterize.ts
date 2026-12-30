import type { LngLat } from '../../types';
import { toPixel, type Frame, Grid } from './grid';

/** A road, track or stream, and how hard it is to cross: 1 a street or track, 2 a main road or stream, 3 a motorway or river. */
export interface BlockLine {
  points: readonly LngLat[];
  rank: number;
}

/** Marks the pixels a line runs through with its rank (the highest where lines meet); sampled at half a pixel so the marks join without a gap, even on a diagonal. */
export function markLines(frame: Frame, lines: readonly BlockLine[], into: Grid): void {
  for (const { points, rank } of lines) {
    let previous: [number, number] | null = null;
    for (const point of points) {
      const here = toPixel(frame, point);
      const [x0, y0] = previous ?? here;
      const steps = Math.max(1, Math.ceil(Math.hypot(here[0] - x0, here[1] - y0) * 2));
      for (let step = 0; step <= steps; step++) {
        const t = step / steps;
        const [x, y] = [Math.floor(x0 + (here[0] - x0) * t), Math.floor(y0 + (here[1] - y0) * t)];
        into.set(x, y, Math.max(rank, into.get(x, y)));
      }
      previous = here;
    }
  }
}

/** Fills the pixels whose middle lies inside the rings (even-odd, so a hole stays empty) with `value`. */
export function fillRings(frame: Frame, rings: readonly (readonly LngLat[])[], value: number, into: Grid): void {
  type Edge = [[number, number], [number, number]];
  const edges = rings.flatMap((ring) =>
    ring.slice(1).map((end, i): Edge => [toPixel(frame, ring[i] ?? end), toPixel(frame, end)]),
  );
  for (let y = 0; y < frame.height; y++) {
    const at = y + 0.5;
    const crossings = edges
      .filter(([a, b]) => a[1] > at !== b[1] > at)
      .map(([a, b]) => a[0] + ((at - a[1]) / (b[1] - a[1])) * (b[0] - a[0]))
      .sort((a, b) => a - b);
    for (let k = 0; k + 1 < crossings.length; k += 2) {
      const [from, to] = [crossings[k] ?? 0, crossings[k + 1] ?? 0];
      for (let x = Math.max(0, Math.ceil(from - 0.5)); x < Math.min(frame.width, to - 0.5); x++) into.set(x, y, value);
    }
  }
}

/** How many of the points fall in each pixel. */
export function countPoints(frame: Frame, points: readonly LngLat[]): Grid {
  const counts = new Grid(frame.width, frame.height);
  for (const point of points) {
    const [x, y] = toPixel(frame, point);
    const [i, j] = [Math.floor(x), Math.floor(y)];
    counts.set(i, j, counts.get(i, j) + 1);
  }
  return counts;
}
