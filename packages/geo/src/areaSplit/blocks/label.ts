import { Grid, sidesOf } from './grid';

/** Gives `label` to the pixels reached from `start` that are open, of the same class and not yet numbered. */
function flood(start: number, label: number, grids: { open: Grid; classes: Grid; labels: Grid }): void {
  const { open, classes, labels } = grids;
  const kind = classes.data[start];
  const stack = [start];
  labels.data[start] = label;
  for (let at = stack.pop(); at !== undefined; at = stack.pop()) {
    for (const [nx, ny] of sidesOf(at % open.width, Math.floor(at / open.width))) {
      const next = ny * open.width + nx;
      const free = open.inside(nx, ny) && open.data[next] === 1 && labels.data[next] === 0;
      if (!free || classes.data[next] !== kind) continue;
      labels.data[next] = label;
      stack.push(next);
    }
  }
}

/**
 * Numbers the pieces of ground: pixels that are `open` and of the same class, joined side to side, get one number from
 * 1 up. A pixel that is not open stays 0.
 */
export function labelPieces(open: Grid, classes: Grid): { labels: Grid; count: number } {
  const labels = new Grid(open.width, open.height);
  let count = 0;
  for (let start = 0; start < open.data.length; start++) {
    if (open.data[start] !== 1 || labels.data[start] !== 0) continue;
    count += 1;
    flood(start, count, { open, classes, labels });
  }
  return { labels, count };
}

/** The pixels at most `reach` pixels from a pixel of `from` (a rounded distance, by two sweeps over the raster). */
export function within(from: Grid, reach: number): Grid {
  const INF = 1_000_000;
  const dist = new Int32Array(from.data.length);
  const { width, height } = from;
  for (let i = 0; i < dist.length; i++) dist[i] = from.data[i] === 1 ? 0 : INF;
  const at = (x: number, y: number) => (from.inside(x, y) ? (dist[y * width + x] ?? INF) : INF);
  const relax = (x: number, y: number, neighbors: readonly [number, number, number][]) => {
    let best = at(x, y);
    for (const [dx, dy, w] of neighbors) best = Math.min(best, at(x + dx, y + dy) + w);
    dist[y * width + x] = best;
  };
  const before: [number, number, number][] = [
    [-1, 0, 3],
    [0, -1, 3],
    [-1, -1, 4],
    [1, -1, 4],
  ];
  const after: [number, number, number][] = [
    [1, 0, 3],
    [0, 1, 3],
    [1, 1, 4],
    [-1, 1, 4],
  ];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) relax(x, y, before);
  for (let y = height - 1; y >= 0; y--) for (let x = width - 1; x >= 0; x--) relax(x, y, after);
  const result = new Grid(width, height);
  for (let i = 0; i < dist.length; i++) result.data[i] = (dist[i] ?? INF) <= reach * 3 ? 1 : 0;
  return result;
}
