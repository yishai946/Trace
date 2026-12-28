import type { Xy } from './planar';
import type { Blocked } from './sweep';

/**
 * Whether a point lies within `radius` of any of the covered centers (#1049), or null with none. The centers sit in
 * square buckets as wide as the radius, so each check looks only at the buckets around the point.
 */
export function coveredAt(centers: readonly Xy[], radius: number): Blocked | null {
  if (centers.length === 0) return null;
  const buckets = new Map<string, Xy[]>();
  const key = (x: number, y: number) => `${Math.floor(x / radius)}:${Math.floor(y / radius)}`;
  for (const center of centers) {
    const k = key(center.x, center.y);
    const bucket = buckets.get(k);
    if (bucket) bucket.push(center);
    else buckets.set(k, [center]);
  }
  return (p) => {
    const bx = Math.floor(p.x / radius);
    const by = Math.floor(p.y / radius);
    for (let dx = -1; dx <= 1; dx += 1)
      for (let dy = -1; dy <= 1; dy += 1)
        if (buckets.get(`${bx + dx}:${by + dy}`)?.some((c) => Math.hypot(c.x - p.x, c.y - p.y) <= radius)) return true;
    return false;
  };
}
