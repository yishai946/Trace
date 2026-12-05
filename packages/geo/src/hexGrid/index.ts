import { isInsidePolygon } from '../geometry';
import type { LngLat, Polygon } from '../types';

/** Center to corner of one cell, in meters (the owner's choice, 2026-12-05). */
export const HEX_CIRCUMRADIUS_METERS = 4;
export const HEX_AREA_SQUARE_METERS = ((3 * Math.sqrt(3)) / 2) * HEX_CIRCUMRADIUS_METERS ** 2;
/**
 * A cell counts as covered by a walk when its center is within this many meters of the walk: every cell the walk
 * crosses (its center is at most the 4 m circumradius away) and the neighbours up to about 5 m from it. A POC value to
 * tune after field tests, like decision 101 was.
 */
export const COVER_REACH_METERS = 5;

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

function centerMeters({ q, r }: HexCell): Meters {
  return { x: HEX_CIRCUMRADIUS_METERS * SQRT3 * (q + r / 2), y: HEX_CIRCUMRADIUS_METERS * 1.5 * r };
}

export function cellKey({ q, r }: HexCell): string {
  return `${q},${r}`;
}

export function hexCenter(origin: LngLat, cell: HexCell): LngLat {
  return toLngLat(origin, centerMeters(cell));
}

/** The six corners of a cell, the first repeated at the end so it is a closed GeoJSON ring. */
export function hexCorners(origin: LngLat, cell: HexCell): LngLat[] {
  const { x, y } = centerMeters(cell);
  const corners = Array.from({ length: 6 }, (_, i) => {
    const angle = (Math.PI / 180) * (60 * i - 30);
    return toLngLat(origin, {
      x: x + HEX_CIRCUMRADIUS_METERS * Math.cos(angle),
      y: y + HEX_CIRCUMRADIUS_METERS * Math.sin(angle),
    });
  });
  const first = corners[0];
  return first ? [...corners, first] : corners;
}

function cellOfMeters({ x, y }: Meters): HexCell {
  const fq = ((SQRT3 / 3) * x - y / 3) / HEX_CIRCUMRADIUS_METERS;
  const fr = ((2 / 3) * y) / HEX_CIRCUMRADIUS_METERS;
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

/** The grid of a polygon: the cells whose center is inside it. Only these can be covered (decision on the hex grid). */
export function cellsOfPolygon(origin: LngLat, polygon: Polygon): HexCell[] {
  const ring = polygon.coordinates[0] ?? [];
  const points = ring.map((p) => toMeters(origin, [p[0] ?? 0, p[1] ?? 0]));
  if (points.length === 0) return [];
  const min = { x: Math.min(...points.map((p) => p.x)), y: Math.min(...points.map((p) => p.y)) };
  const max = { x: Math.max(...points.map((p) => p.x)), y: Math.max(...points.map((p) => p.y)) };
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
