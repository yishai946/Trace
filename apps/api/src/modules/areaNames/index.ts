import { areaNameCandidates } from '@trace/domain';
import type { LngLatPolygon } from '@trace/geo';
import type { ServiceDeps } from '../serviceDeps';
import { surroundingsOf } from './areaNames.surroundings';

/**
 * The place part of each new area's name: candidates from the map by rule, and the clearest chosen by the Decisions API.
 * Never fails the caller: an area with no name to give gets `null` and keeps its number only.
 */
export async function placesOfAreas(
  { db, areaNameChooser, log }: Pick<ServiceDeps, 'db' | 'areaNameChooser' | 'log'>,
  missionId: string,
  polygons: readonly LngLatPolygon[],
): Promise<(string | null)[]> {
  if (polygons.length === 0) return [];
  try {
    const candidates = (await surroundingsOf(db, missionId, polygons)).map(areaNameCandidates);
    const chosen = areaNameChooser ? await areaNameChooser(candidates) : [];
    return candidates.map((names, i) => names[chosen[i] ?? 0] ?? names[0] ?? null);
  } catch (error) {
    log.warn({ err: error, missionId }, 'The areas could not be named after their surroundings');
    return polygons.map(() => null);
  }
}
