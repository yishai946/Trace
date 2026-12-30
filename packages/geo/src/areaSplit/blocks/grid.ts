import type { HexCell } from '../../hexGrid';
import type { LngLat } from '../../types';

const METERS_PER_DEGREE = (6_371_008.8 * Math.PI) / 180;
const SQRT3 = Math.sqrt(3);

/** A whole number for each square of a raster; outside the raster every square reads 0. */
export class Grid {
  readonly data: Int32Array;

  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.data = new Int32Array(width * height);
  }

  inside(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  get(x: number, y: number): number {
    return this.inside(x, y) ? (this.data[y * this.width + x] ?? 0) : 0;
  }

  set(x: number, y: number, value: number): void {
    if (this.inside(x, y)) this.data[y * this.width + x] = value;
  }
}

/** The flat plane of a raster: meters east and north of the grid's origin, cut into square pixels of `px` meters. */
export interface Frame {
  origin: LngLat;
  px: number;
  /** The meters of the raster's south-west corner. */
  minX: number;
  minY: number;
  width: number;
  height: number;
}

const cosLat = (origin: LngLat) => Math.cos((origin[1] * Math.PI) / 180);

export function toMeters(origin: LngLat, [lng, lat]: LngLat): [number, number] {
  return [(lng - origin[0]) * cosLat(origin) * METERS_PER_DEGREE, (lat - origin[1]) * METERS_PER_DEGREE];
}

export function fromMeters(origin: LngLat, x: number, y: number): LngLat {
  return [origin[0] + x / (cosLat(origin) * METERS_PER_DEGREE), origin[1] + y / METERS_PER_DEGREE];
}

/** The meters of a raster corner (pixel units, y up). */
export const cornerMeters = (frame: Frame, vx: number, vy: number): [number, number] => [
  frame.minX + vx * frame.px,
  frame.minY + vy * frame.px,
];

/** Where a point falls on the raster, in pixel units (not rounded). */
export function toPixel(frame: Frame, point: LngLat): [number, number] {
  const [x, y] = toMeters(frame.origin, point);
  return [(x - frame.minX) / frame.px, (y - frame.minY) / frame.px];
}

/** The cell of a pointy-top hex grid of circumradius `size` that holds the point (meters from the grid's origin). */
export function hexAtMeters(x: number, y: number, size: number): HexCell {
  const r = y / (1.5 * size);
  const q = x / (size * SQRT3) - r / 2;
  const s = -q - r;
  let [rq, rr] = [Math.round(q), Math.round(r)];
  const rs = Math.round(s);
  const [dq, dr, ds] = [Math.abs(rq - q), Math.abs(rr - r), Math.abs(rs - s)];
  if (dq > dr && dq > ds) rq = -rr - rs;
  else if (dr > ds) rr = -rq - rs;
  return { q: rq + 0, r: rr + 0 };
}

/** The four squares that share a side with (x, y). */
export const sidesOf = (x: number, y: number): [number, number][] => [
  [x + 1, y],
  [x - 1, y],
  [x, y + 1],
  [x, y - 1],
];
