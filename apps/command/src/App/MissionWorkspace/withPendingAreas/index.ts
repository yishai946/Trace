import type { Polygon } from '@trace/geo';
import type { MissionMapData } from '@trace/map';

/** The map's data with the areas still being saved, drawn as free areas with no name yet. */
export function withPendingAreas(
  data: MissionMapData,
  pending: readonly { id: string; geometry: Polygon }[],
): MissionMapData {
  if (pending.length === 0) return data;
  const areas = pending.map((area) => ({ ...area, name: 'נשמר…', status: 'unassigned' as const, coverage: null }));
  return { ...data, polygons: [...data.polygons, ...areas] };
}

/** A pending area has no saved polygon yet, so a click on it opens nothing. */
export const isPendingArea = (id: string | null) => !!id?.startsWith('pending-');
