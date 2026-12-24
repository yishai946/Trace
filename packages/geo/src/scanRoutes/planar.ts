import { fromItm, toItm } from '../itm';
import type { LngLat, Polygon } from '../types';

/** A point in the scan frame, meters: `x` runs along the stripes, `y` across them. */
export interface Xy {
  x: number;
  y: number;
}

/**
 * The plane the scan is laid out in: the Israeli grid (meters), moved to the polygon's first vertex and turned so the
 * stripes run along `x`. `angle` is the stripes' direction, radians from east, counterclockwise.
 */
export interface ScanFrame {
  originE: number;
  originN: number;
  angle: number;
}

export function frameOf(polygon: Polygon, angle: number): ScanFrame {
  const first = polygon.coordinates[0]?.[0];
  const origin = first ? toItm([first[0] ?? 0, first[1] ?? 0]) : { easting: 0, northing: 0 };
  return { originE: origin.easting, originN: origin.northing, angle };
}

/** Meters east and north of the frame's origin. */
export function toLocal(frame: ScanFrame, point: LngLat): { e: number; n: number } {
  const { easting, northing } = toItm(point);
  return { e: easting - frame.originE, n: northing - frame.originN };
}

export function toFrame(frame: ScanFrame, point: LngLat): Xy {
  const { e, n } = toLocal(frame, point);
  const cos = Math.cos(frame.angle);
  const sin = Math.sin(frame.angle);
  return { x: e * cos + n * sin, y: -e * sin + n * cos };
}

export function fromFrame(frame: ScanFrame, { x, y }: Xy): LngLat {
  const cos = Math.cos(frame.angle);
  const sin = Math.sin(frame.angle);
  return fromItm({ easting: frame.originE + x * cos - y * sin, northing: frame.originN + x * sin + y * cos });
}

/** The polygon's rings (outer, then holes) in the scan frame. */
export function ringsInFrame(frame: ScanFrame, polygon: Polygon): Xy[][] {
  return polygon.coordinates.map((ring) => ring.map(([lng = 0, lat = 0]) => toFrame(frame, [lng, lat])));
}

/** Even-odd test over all rings, so a hole is outside. */
export function insideRings(rings: readonly Xy[][], { x, y }: Xy): boolean {
  let inside = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i];
      const b = ring[j];
      if (!a || !b) continue;
      if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
    }
  }
  return inside;
}

/** Where the line `y` crosses the rings, as inside intervals `[from, to]` sorted along `x`. */
export function intervalsAt(rings: readonly Xy[][], y: number): [number, number][] {
  const crossings: number[] = [];
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i];
      const b = ring[j];
      if (!a || !b || a.y > y === b.y > y) continue;
      crossings.push(a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y));
    }
  }
  crossings.sort((p, q) => p - q);
  const intervals: [number, number][] = [];
  for (let i = 0; i + 1 < crossings.length; i += 2) {
    const from = crossings[i] ?? 0;
    const to = crossings[i + 1] ?? 0;
    if (to - from > 1e-6) intervals.push([from, to]);
  }
  return intervals;
}

export const distance = (a: Xy, b: Xy) => Math.hypot(b.x - a.x, b.y - a.y);
