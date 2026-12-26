import { cellKey, hexCorners, type HexCell } from '../hexGrid';
import type { LngLat } from '../types';

/** The neighbor across edge `i` (corner `i` to corner `i + 1`) of a pointy-top cell, as `hexCorners` draws it. */
const NEIGHBORS: readonly HexCell[] = [
  { q: 1, r: 0 },
  { q: 0, r: 1 },
  { q: -1, r: 1 },
  { q: -1, r: 0 },
  { q: 0, r: -1 },
  { q: 1, r: -1 },
];

/**
 * Where each corner lies from the cell's center, in whole half-widths (x) and half-radii (y), so two cells that share
 * a corner give it the same key without rounding a coordinate.
 */
const CORNER_OFFSETS: readonly (readonly [number, number])[] = [
  [1, -1],
  [1, 1],
  [0, 2],
  [-1, 1],
  [-1, -1],
  [0, -2],
];

interface Edge {
  to: string;
  from: LngLat;
}

function cornerKey({ q, r }: HexCell, corner: number): string {
  const [dx, dy] = CORNER_OFFSETS[corner % 6] ?? [0, 0];
  return `${2 * q + r + dx},${3 * r + dy}`;
}

/** Follows the edges from `start` until they come back to it: a closed ring, or null when the chain breaks. */
function walkRing(edges: Map<string, Edge[]>, start: string): LngLat[] | null {
  const ring: LngLat[] = [];
  let key = start;
  while (key !== start || ring.length === 0) {
    const edge = edges.get(key)?.pop();
    if (!edge) return null;
    ring.push(edge.from);
    key = edge.to;
  }
  const head = ring[0];
  return head ? [...ring, head] : null;
}

/**
 * The outlines of a set of cells of one grid: every edge a cell shares with a cell outside the set, chained into closed
 * rings (the outer boundary of each piece, and the boundary of each hole). The set may be in several pieces. `size` is
 * the circumradius of the grid's cells, in meters.
 */
export function hexRegionRings(origin: LngLat, cells: readonly HexCell[], size: number): LngLat[][] {
  const inside = new Set(cells.map(cellKey));
  const edges = new Map<string, Edge[]>();
  for (const cell of cells) {
    const corners = hexCorners(origin, cell, size);
    NEIGHBORS.forEach((step, i) => {
      if (inside.has(cellKey({ q: cell.q + step.q, r: cell.r + step.r }))) return;
      const from = corners[i];
      if (!from) return;
      const key = cornerKey(cell, i);
      edges.set(key, [...(edges.get(key) ?? []), { to: cornerKey(cell, i + 1), from }]);
    });
  }
  const rings: LngLat[][] = [];
  for (const [start, first] of edges) {
    while (first.length > 0) {
      const ring = walkRing(edges, start);
      if (ring) rings.push(ring);
    }
  }
  return rings;
}
