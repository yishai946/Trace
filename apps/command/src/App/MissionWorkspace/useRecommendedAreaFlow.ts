import type { LngLat } from '@trace/geo';
import { recommendedLevels } from '../../mission/recommendedArea';
import { useRecommendedArea } from '../../mission/recommendedArea/useRecommendedArea';
import { useProbability } from '../../mission/missionQueries';
import type { usePolygonEdit } from './usePolygonEdit';

/**
 * "Create a search area from the recommended area" (UC-C25): the probability map's Containment as a draft on the map,
 * saved as a search area through the usual creation, which then opens it for editing (UC-C06).
 */
export function useRecommendedAreaFlow(missionId: string, polygon: ReturnType<typeof usePolygonEdit>) {
  const { data } = useProbability(missionId);
  const map = data?.map ?? null;
  const area = useRecommendedArea(map);
  const draftRing: LngLat[] | null = area.open ? (area.piece?.polygon.coordinates[0] ?? null) : null;
  return {
    ...area,
    draftRing,
    hasMap: recommendedLevels(map).length > 0,
    save: () => {
      if (area.piece) polygon.create(area.piece.polygon, area.close);
    },
  };
}
