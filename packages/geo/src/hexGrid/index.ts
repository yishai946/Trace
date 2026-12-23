import { isInsidePolygon } from '../geometry';
import type { LngLat, Polygon } from '../types';

/**
 * Center to corner of one cell, in meters. The owner first chose 4 m (2026-12-05), then asked for larger cells to keep
 * the map light (2026-12-06): 6 m has 2.25 times fewer cells and still about the width one searcher sees.
 */
export const HEX_CIRCUMRADIUS_METERS = 6;
export const HEX_AREA_SQUARE_METERS = ((3 * Math.sqrt(3)) / 2) * HEX_CIRCUMRADIUS_METERS ** 2;
/**
 * A cell counts as covered by a walk when its center is within this many meters of the walk: every cell the walk
 * crosses (its center is at most the circumradius away), a strip about 12 m wide. A POC value to tune after field
 * tests, like decision 101 was.
 */
export const COVER_REACH_METERS = HEX_CIRCUMRADIUS_METERS;

/** How many cell widths one coarse cell spans, for the map zoomed out (`coarseCell`). */
export const HEX_COARSE_FACTOR = 4;

/** A cell of a polygon's grid in axial coordinates; cell 0,0 is centered on the grid's origin. */
export interface HexCell {
  q: number;
  r: number;
}

const METERS_PER_DEGREE = (6_371_008.8 * Math.PI) / 180;
const SQRT3 = Math.sqrt(3);

interface Meters {
  x: number;
  y: number;
}

/** Meters east and north of the origin: flat enough over a polygon, and the same in the API and in Command. */
function toMeters(origin: LngLat, [lng, lat]: LngLat): Meters {
  return {
    x: (lng - origin[0]) * Math.cos((origin[1] * Math.PI) / 180) * METERS_PER_DEGREE,
    y: (lat - origin[1]) * METERS_PER_DEGREE,
  };
}

function toLngLat(origin: LngLat, { x, y }: Meters): LngLat {
  return [
    origin[0] + x / (Math.cos((origin[1] * Math.PI) / 180) * METERS_PER_DEGREE),
    origin[1] + y / METERS_PER_DEGREE,
  ];
}

function centerMeters({ q, r }: HexCell, size = HEX_CIRCUMRADIUS_METERS): Meters {
  return { x: size * SQRT3 * (q + r / 2), y: size * 1.5 * r };
}

export function cellKey({ q, r }: HexCell): string {
  return `${q},${r}`;
}

export function hexCenter(origin: LngLat, cell: HexCell, size = HEX_CIRCUMRADIUS_METERS): LngLat {
  return toLngLat(origin, centerMeters(cell, size));
}

/**
 * The six corners of a cell, the first repeated at the end so it is a closed GeoJSON ring. `size` is the circumradius:
 * a coarse cell is drawn with `HEX_CIRCUMRADIUS_METERS * HEX_COARSE_FACTOR`.
 */
export function hexCorners(origin: LngLat, cell: HexCell, size = HEX_CIRCUMRADIUS_METERS): LngLat[] {
  const { x, y } = centerMeters(cell, size);
  const corners = Array.from({ length: 6 }, (_, i) => {
    const angle = (Math.PI / 180) * (60 * i - 30);
    return toLngLat(origin, {
      x: x + size * Math.cos(angle),
      y: y + size * Math.sin(angle),
    });
  });
  const first = corners[0];
  return first ? [...corners, first] : corners;
}

function cellOfMeters({ x, y }: Meters, size = HEX_CIRCUMRADIUS_METERS): HexCell {
  const fq = ((SQRT3 / 3) * x - y / 3) / size;
  const fr = ((2 / 3) * y) / size;
  // Cube rounding: round all three axes, then fix the one that moved most.
  const fs = -fq - fr;
  let q = Math.round(fq);
  let r = Math.round(fr);
  const s = Math.round(fs);
  const dq = Math.abs(q - fq);
  const dr = Math.abs(r - fr);
  const ds = Math.abs(s - fs);
  if (dq > dr && dq > ds) q = -r - s;
  else if (dr > ds) r = -q - s;
  return { q: q + 0, r: r + 0 };
}

/** The cell a point lies in. */
export function hexOfPoint(origin: LngLat, point: LngLat): HexCell {
  return cellOfMeters(toMeters(origin, point));
}

/** The cell of a grid with its own origin and `size` (circumradius, meters) that a point lies in. */
export function hexOfPointAtSize(origin: LngLat, point: LngLat, size: number): HexCell {
  return cellOfMeters(toMeters(origin, point), size);
}

/**
 * The coarse cell a cell falls in, for drawing the covered ground zoomed out: a hexagon `HEX_COARSE_FACTOR` times
 * wider, on a grid with the same origin. Hexagons do not nest exactly, so a coarse cell stands for the cells whose
 * center lies in it.
 */
export function coarseCell(cell: HexCell): HexCell {
  return cellOfMeters(centerMeters(cell), HEX_CIRCUMRADIUS_METERS * HEX_COARSE_FACTOR);
}

/** Whether a cell's center lies inside the polygon: only such cells count for its Coverage. */
export function isCellInside(origin: LngLat, cell: HexCell, polygon: Polygon): boolean {
  return isInsidePolygon(hexCenter(origin, cell), polygon);
}

/** Calls `visit` for every cell whose center lies in the box (meters), a little wider so none at the edge is missed. */
function eachCellInBox(min: Meters, max: Meters, visit: (cell: HexCell, center: Meters) => void): void {
  const rowHeight = HEX_CIRCUMRADIUS_METERS * 1.5;
  const columnWidth = HEX_CIRCUMRADIUS_METERS * SQRT3;
  for (let r = Math.floor(min.y / rowHeight) - 1; r <= Math.ceil(max.y / rowHeight) + 1; r++) {
    for (let q = Math.floor(min.x / columnWidth - r / 2) - 1; q <= Math.ceil(max.x / columnWidth - r / 2) + 1; q++) {
      const cell = { q, r };
      visit(cell, centerMeters(cell));
    }
  }
}

/** A box of longitude and latitude: the map's visible area. */
export interface LngLatBox {
  west: number;
  south: number;
  east: number;
  north: number;
}

/**
 * The grid of a polygon: the cells whose center is inside it. Only these can be covered (decision 103). With `within`,
 * only the cells in that box: the map asks for the visible area only, so the cost follows the screen, not the polygon.
 */
export function cellsOfPolygon(origin: LngLat, polygon: Polygon, within?: LngLatBox): HexCell[] {
  const ring = polygon.coordinates[0] ?? [];
  const points = ring.map((p) => toMeters(origin, [p[0] ?? 0, p[1] ?? 0]));
  if (points.length === 0) return [];
  const min = { x: Math.min(...points.map((p) => p.x)), y: Math.min(...points.map((p) => p.y)) };
  const max = { x: Math.max(...points.map((p) => p.x)), y: Math.max(...points.map((p) => p.y)) };
  if (within) {
    const sw = toMeters(origin, [within.west, within.south]);
    const ne = toMeters(origin, [within.east, within.north]);
    min.x = Math.max(min.x, sw.x);
    min.y = Math.max(min.y, sw.y);
    max.x = Math.min(max.x, ne.x);
    max.y = Math.min(max.y, ne.y);
    if (min.x > max.x || min.y > max.y) return [];
  }
  const cells: HexCell[] = [];
  eachCellInBox(min, max, (cell, center) => {
    if (center.x < min.x || center.x > max.x || center.y < min.y || center.y > max.y) return;
    if (isInsidePolygon(toLngLat(origin, center), polygon)) cells.push(cell);
  });
  return cells;
}

function distanceToSegment(p: Meters, a: Meters, b: Meters): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSquared));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/**
 * The cells a walk along the positions covers: those whose center is within `reach` meters of the walk. A single
 * position covers the cells around it; no positions cover nothing. The result has no cell twice.
 */
export function cellsAlongPath(origin: LngLat, positions: readonly LngLat[], reach = COVER_REACH_METERS): HexCell[] {
  const points = positions.map((p) => toMeters(origin, p));
  const found = new Map<string, HexCell>();
  points.forEach((a, i) => {
    const b = points[i + 1] ?? a;
    if (i > 0 && !points[i + 1]) return;
    const min = { x: Math.min(a.x, b.x) - reach, y: Math.min(a.y, b.y) - reach };
    const max = { x: Math.max(a.x, b.x) + reach, y: Math.max(a.y, b.y) + reach };
    eachCellInBox(min, max, (cell, center) => {
      if (distanceToSegment(center, a, b) <= reach) found.set(cellKey(cell), cell);
    });
  });
  return [...found.values()];
}
