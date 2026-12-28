import { barrierKey, hexCenter, hexOfPointAtSize, type HexCell, type LngLat } from '@trace/geo';

const METERS_PER_DEGREE_LAT = 111_195;
/** A line is sampled this many times per cell width, so it cannot step over a cell. */
const SAMPLES_PER_CELL = 3;
const NEIGHBOR_STEPS: readonly HexCell[] = [
  { q: 1, r: 0 },
  { q: 0, r: 1 },
  { q: -1, r: 1 },
  { q: -1, r: 0 },
  { q: 0, r: -1 },
  { q: 1, r: -1 },
];

interface Walk {
  origin: LngLat;
  size: number;
  edges: Set<string>;
}

type Meters = [x: number, y: number];

const toMeters = (origin: LngLat, [lng, lat]: LngLat): Meters => [
  (lng - origin[0]) * Math.cos((origin[1] * Math.PI) / 180) * METERS_PER_DEGREE_LAT,
  (lat - origin[1]) * METERS_PER_DEGREE_LAT,
];

const side = (a: Meters, b: Meters, c: Meters) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

/** Whether the segments a-b and c-d cross each other. */
function segmentsCross(a: Meters, b: Meters, c: Meters, d: Meters): boolean {
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}

/** Marks every edge from a cell to a touching cell whose line between the two centers the segment from-to crosses. */
function markAround(walk: Walk, cell: HexCell, from: Meters, to: Meters): void {
  const here = toMeters(walk.origin, hexCenter(walk.origin, cell, walk.size));
  for (const step of NEIGHBOR_STEPS) {
    const next = { q: cell.q + step.q, r: cell.r + step.r };
    const there = toMeters(walk.origin, hexCenter(walk.origin, next, walk.size));
    if (segmentsCross(from, to, here, there)) walk.edges.add(barrierKey(cell, next));
  }
}

/** Walks along one stretch of a line in steps shorter than a cell and marks the edges around each cell it passes. */
function markSegment(walk: Walk, from: LngLat, to: LngLat): void {
  const [start, end] = [toMeters(walk.origin, from), toMeters(walk.origin, to)];
  const length = Math.hypot(end[0] - start[0], end[1] - start[1]);
  const count = Math.max(1, Math.ceil(length / (walk.size / SAMPLES_PER_CELL)));
  for (let k = 0; k <= count; k++) {
    const point: LngLat = [from[0] + ((to[0] - from[0]) * k) / count, from[1] + ((to[1] - from[1]) * k) / count];
    markAround(walk, hexOfPointAtSize(walk.origin, point, walk.size), start, end);
  }
}

/**
 * The edges between touching cells that a line separates, as `barrierKey`s: the line crosses the line between the
 * centers of the two cells, so a region that grows from one to the other would cross a road or a river. A line along a
 * row of cells separates the rows on its two sides, not the cells along it.
 */
export function barrierEdgesOf(lines: readonly (readonly LngLat[])[], origin: LngLat, cellSizeMeters: number) {
  const walk: Walk = { origin, size: cellSizeMeters, edges: new Set() };
  for (const line of lines) {
    for (let i = 1; i < line.length; i++) {
      const [from, to] = [line[i - 1], line[i]];
      if (from && to) markSegment(walk, from, to);
    }
  }
  return walk.edges;
}
