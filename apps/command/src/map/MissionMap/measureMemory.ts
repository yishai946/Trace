import type { LngLat } from '@trace/geo';

// Outside the components: the map is taken off the screen and put back (a phone's other tabs, a reload of the mission's
// data), and a finished measuring line must still be on it afterwards.
const finished = new Map<string, LngLat[]>();

/** Remembers the finished line of a mission's map, or forgets it with `null`. */
export function rememberMeasure(key: string, points: LngLat[] | null): void {
  if (points && points.length > 1) finished.set(key, points);
  else finished.delete(key);
}

/** The finished measuring line the mission's map had when it was last on the screen. */
export function recalledMeasure(key: string | undefined): LngLat[] {
  return (key && finished.get(key)) || [];
}
