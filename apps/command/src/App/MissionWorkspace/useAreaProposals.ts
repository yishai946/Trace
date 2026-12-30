import { useState } from 'react';
import { DEFAULT_ZONE, type ZoneLevel } from '../../mission/smartSplit';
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
  const [level, setLevel] = useState<ZoneLevel>(DEFAULT_ZONE);
  const smartSplit = useSmartSplitFlow(missionId, {
    closeOthers: recommended.close,
    fitMap,
    existing: polygon.polygons.map((p) => p.geometry),
    level,
  });
  /** The panel is open and the commander has not yet chosen how to divide: nothing is calculated until they do. */
  const [choosing, setChoosing] = useState(false);
  return {
    recommended: {
      ...recommended,
      start: () => {
        setChoosing(false);
        smartSplit.close();
        recommended.start();
      },
    },
    smartSplit: {
      ...smartSplit,
      start: () => {
        setChoosing(false);
        smartSplit.start();
      },
    },
    /** A smart split that makes up for these less relevant areas. */
    replaceAreas: (ids: string[]) => {
      setChoosing(false);
      smartSplit.start(ids);
    },
    division: {
      choosing,
      /** The zone of the probability map the smart split works in, chosen before it calculates. */
      level,
      setLevel,
      hasMap: smartSplit.hasMap,
      /** Opens the panel with the choice between the two ways; nothing runs yet. */
      start: () => {
        smartSplit.close();
        recommended.close();
        setChoosing(true);
      },
      cancel: () => setChoosing(false),
    },
    draft: {
      draftArea: recommended.draftRings,
      draftAreas: smartSplit.draftAreas,
      splitCalculating: smartSplit.open && smartSplit.loading,
    },
  };
}

export type AreaProposals = Pick<
  ReturnType<typeof useAreaProposals>,
  'recommended' | 'smartSplit' | 'division' | 'replaceAreas'
>;
