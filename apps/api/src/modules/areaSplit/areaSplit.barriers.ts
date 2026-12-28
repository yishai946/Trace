import { barrierKey, hexDistance, hexOfPointAtSize, type HexCell, type LngLat } from '@trace/geo';

interface Walk {
  origin: LngLat;
  size: number;
  edges: Set<string>;
}

const METERS_PER_DEGREE_LAT = 111_195;
/** A line is sampled this many times per cell width, so it cannot step over a cell. */
const SAMPLES_PER_CELL = 3;

const metersBetween = (a: LngLat, b: LngLat): number =>
  Math.hypot((b[0] - a[0]) * Math.cos((a[1] * Math.PI) / 180), b[1] - a[1]) * METERS_PER_DEGREE_LAT;

/** Walks from one point of a line to the next in steps shorter than a cell and marks each edge it passes over. */
function markSegment(walk: Walk, from: LngLat, to: LngLat, last: HexCell | null): HexCell | null {
  const count = Math.max(1, Math.ceil(metersBetween(from, to) / (walk.size / SAMPLES_PER_CELL)));
  let previous = last;
  for (let k = 1; k <= count; k++) {
    const point: LngLat = [from[0] + ((to[0] - from[0]) * k) / count, from[1] + ((to[1] - from[1]) * k) / count];
    const cell = hexOfPointAtSize(walk.origin, point, walk.size);
    if (previous && hexDistance(previous, cell) === 1) walk.edges.add(barrierKey(previous, cell));
    previous = cell;
  }
  return previous;
}

/**
 * The edges between touching cells that a line runs along or across, as `barrierKey`s: a road or a river that a region
 * must not grow over. The line is followed in steps shorter than a cell, and each time it passes from one cell into a
 * touching one that edge is marked.
 */
export function barrierEdgesOf(lines: readonly (readonly LngLat[])[], origin: LngLat, cellSizeMeters: number) {
  const walk: Walk = { origin, size: cellSizeMeters, edges: new Set() };
  for (const line of lines) {
    let last = line[0] ? hexOfPointAtSize(origin, line[0], cellSizeMeters) : null;
    for (let i = 1; i < line.length; i++) {
      const [from, to] = [line[i - 1], line[i]];
      if (from && to) last = markSegment(walk, from, to, last);
    }
  }
  return walk.edges;
}
