import { fromItm, toItm } from '../itm';
import type { LngLat } from '../types';

/** A point in meters on the Israeli grid, where distances and bearings are plain geometry. */
export interface Local {
  e: number;
  n: number;
}

export const local = (point: LngLat): Local => {
  const { easting, northing } = toItm(point);
  return { e: easting, n: northing };
};
export const lngLatOf = (p: Local): LngLat => fromItm({ easting: p.e, northing: p.n });
export const meters = (a: Local, b: Local) => Math.hypot(b.e - a.e, b.n - a.n);
export const bearingOf = (a: Local, b: Local) => ((Math.atan2(b.e - a.e, b.n - a.n) * 180) / Math.PI + 360) % 360;

/** The nearest point of the lines to the position, and how far it is. */
export function nearestOnLines(
  position: LngLat,
  lines: readonly (readonly LngLat[])[],
): { point: Local; meters: number } | null {
  const p = local(position);
  let best: { point: Local; meters: number } | null = null;
  for (const line of lines) {
    const xs = line.map(local);
    xs.forEach((a, i) => {
      const b = xs[i + 1] ?? a;
      const de = b.e - a.e;
      const dn = b.n - a.n;
      const length2 = de * de + dn * dn;
      const t = length2 ? Math.max(0, Math.min(1, ((p.e - a.e) * de + (p.n - a.n) * dn) / length2)) : 0;
      const point = { e: a.e + de * t, n: a.n + dn * t };
      const distance = meters(p, point);
      if (!best || distance < best.meters) best = { point, meters: distance };
    });
  }
  return best;
}
