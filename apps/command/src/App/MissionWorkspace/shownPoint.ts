import type { LngLat } from '@trace/geo';
import type { PointGeometry, Sighting } from '@trace/schemas';

/**
 * Where the point chosen in the sightings panel is: a sighting, the current LKP (`lkp`) or an earlier one. Read from the
 * data rather than the map symbols, because an accepted sighting is drawn as an LKP.
 */
export function shownPoint(
  id: string | null,
  sightings: Sighting[] | undefined,
  lkp: { position: PointGeometry } | null | undefined,
  lkps?: { id: string; position: PointGeometry }[],
): LngLat | null {
  if (id === null) return null;
  const point = id === 'lkp' ? lkp : (sightings?.find((s) => s.id === id) ?? lkps?.find((p) => p.id === id));
  return point ? point.position.coordinates : null;
}
