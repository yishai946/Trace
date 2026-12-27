import type { LandCover } from '../terrain';
import type { LngLat } from '../types';
import { toLocal, type ScanFrame } from './planar';

/** What the ground is at one place, as the server's terrain layers give it (#585). `null` where a layer has no data. */
export interface TerrainSample {
  position: LngLat;
  elevationM: number | null;
  slopeDeg: number | null;
  landCover: LandCover | null;
}

/**
 * Stripe spacing by what a searcher can see across (#605). TBD in the spec: open ground is seen far, a forest or
 * dense brush only close by, so their stripes are narrower. Meters.
 */
export const STRIPE_SPACING_METERS: Record<LandCover | 'unknown', number> = {
  grass: 30,
  crop: 30,
  bare: 30,
  snow: 30,
  moss: 30,
  wetland: 25,
  water: 30,
  shrub: 20,
  built: 20,
  tree: 15,
  mangrove: 15,
  unknown: 25,
};

/** The spacing of the ground most of the polygon has. */
export function spacingOf(samples: readonly TerrainSample[]): number {
  const counts = new Map<LandCover, number>();
  for (const { landCover } of samples) if (landCover) counts.set(landCover, (counts.get(landCover) ?? 0) + 1);
  let most: LandCover | null = null;
  for (const [cover, count] of counts) if (most === null || count > (counts.get(most) ?? 0)) most = cover;
  return STRIPE_SPACING_METERS[most ?? 'unknown'];
}

/**
 * The direction elevation rises fastest over the whole polygon, from a least-squares plane through the samples
 * (east, north, unit length), or null without enough elevations or on flat ground.
 */
export function uphillOf(frame: ScanFrame, samples: readonly TerrainSample[]): { e: number; n: number } | null {
  const points = samples.flatMap((s) =>
    s.elevationM === null ? [] : [{ ...toLocal(frame, s.position), z: s.elevationM }],
  );
  if (points.length < 3) return null;
  const mean = (f: (p: (typeof points)[number]) => number) => points.reduce((sum, p) => sum + f(p), 0) / points.length;
  const me = mean((p) => p.e);
  const mn = mean((p) => p.n);
  const mz = mean((p) => p.z);
  const see = mean((p) => (p.e - me) ** 2);
  const snn = mean((p) => (p.n - mn) ** 2);
  const sen = mean((p) => (p.e - me) * (p.n - mn));
  const sez = mean((p) => (p.e - me) * (p.z - mz));
  const snz = mean((p) => (p.n - mn) * (p.z - mz));
  const det = see * snn - sen * sen;
  if (Math.abs(det) < 1e-9) return null;
  const a = (sez * snn - snz * sen) / det;
  const b = (snz * see - sez * sen) / det;
  const length = Math.hypot(a, b);
  // Below 1% the ground counts as flat: the polygon's shape decides then.
  return length < 0.01 ? null : { e: a / length, n: b / length };
}

/** Finds the nearest sample of a point quickly: samples bucketed on a coarse grid in the frame's meters. */
export function nearestSample(frame: ScanFrame, samples: readonly TerrainSample[]) {
  const CELL = 50;
  /** Farther than this many buckets (about 250 m) the ground is not known there. */
  const MAX_RINGS = 5;
  const buckets = new Map<string, { e: number; n: number; sample: TerrainSample }[]>();
  for (const sample of samples) {
    const p = toLocal(frame, sample.position);
    const key = `${Math.floor(p.e / CELL)},${Math.floor(p.n / CELL)}`;
    buckets.set(key, [...(buckets.get(key) ?? []), { ...p, sample }]);
  }
  const around = (e: number, n: number, ring: number) => {
    const cells: { e: number; n: number; sample: TerrainSample }[] = [];
    for (let i = -ring; i <= ring; i += 1)
      for (let j = -ring; j <= ring; j += 1)
        if (Math.max(Math.abs(i), Math.abs(j)) === ring)
          cells.push(...(buckets.get(`${Math.floor(e / CELL) + i},${Math.floor(n / CELL) + j}`) ?? []));
    return cells;
  };
  return ({ e, n }: { e: number; n: number }): TerrainSample | null => {
    let best: { sample: TerrainSample; d: number } | null = null;
    // A bucket of ring r + 1 is at least r buckets away, so the search goes on until no farther ring can be closer.
    for (let ring = 0; ring <= MAX_RINGS && (!best || (ring - 1) * CELL < best.d); ring += 1) {
      for (const c of around(e, n, ring)) {
        const d = Math.hypot(c.e - e, c.n - n);
        if (!best || d < best.d) best = { sample: c.sample, d };
      }
    }
    return best?.sample ?? null;
  };
}

/** Walking speed in meters per second on a grade (rise over run), by Tobler's hiking function. */
export function toblerSpeed(grade: number): number {
  return (6 * Math.exp(-3.5 * Math.abs(grade + 0.05)) * 1000) / 3600;
}

/**
 * Ground a scan route must not cross: water, and a slope from this many degrees up. Not in the spec: our cautious
 * estimate, so a route never leads a searcher into a lake or onto a face to climb (30 degrees is where hiking turns
 * to scrambling for most people). Meters of slope are read from the terrain layers (#974).
 */
export const BLOCKED_SLOPE_DEGREES = 30;

/** Whether the ground at a sample is not for walking. `null` (no sample near) is not blocked: it is unknown. */
export function isBlocked(sample: TerrainSample | null): boolean {
  if (!sample) return false;
  return sample.landCover === 'water' || (sample.slopeDeg !== null && sample.slopeDeg >= BLOCKED_SLOPE_DEGREES);
}

/**
 * What the commander must know about the ground under a draft: the share of the polygon that gets no stripe because
 * it is blocked, and the share the terrain layers say nothing about, where nothing was checked. Samples lie on an
 * even grid in the polygon, so their shares are the shares of its area. With no samples at all, all is unknown.
 */
export function terrainSummary(samples: readonly TerrainSample[]): { blockedShare: number; unknownShare: number } {
  if (samples.length === 0) return { blockedShare: 0, unknownShare: 1 };
  const blocked = samples.filter((s) => isBlocked(s)).length;
  const unknown = samples.filter((s) => s.landCover === null && s.slopeDeg === null).length;
  return { blockedShare: blocked / samples.length, unknownShare: unknown / samples.length };
}
