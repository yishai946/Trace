import type { MapFocus } from '../../map/MissionMap';
import type { usePolygonEdit } from './usePolygonEdit';
import { useRecommendedAreaFlow } from './useRecommendedAreaFlow';
import { useSmartSplitFlow } from './useSmartSplitFlow';

/**
 * The two ways to propose search areas from the probability map: the recommended area (UC-C25) and the smart split
 * (decision 134). Opening one closes the other, and each draws its draft on the map.
 */
export function useAreaProposals(
  missionId: string,
  polygon: ReturnType<typeof usePolygonEdit>,
  fitMap: (focus: MapFocus) => void,
) {
  const recommended = useRecommendedAreaFlow(missionId, polygon);
  const smartSplit = useSmartSplitFlow(
    missionId,
    recommended.close,
    fitMap,
    polygon.polygons.map((p) => p.geometry),
  );
  return {
    recommended: {
      ...recommended,
      start: () => {
        smartSplit.close();
        recommended.start();
      },
    },
    smartSplit,
    draft: { draftArea: recommended.draftRings, draftAreas: smartSplit.draftAreas },
  };
}

export type AreaProposals = Pick<ReturnType<typeof useAreaProposals>, 'recommended' | 'smartSplit'>;
