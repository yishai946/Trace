import type { ProbabilityView } from '@trace/map';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { useState, type RefObject } from 'react';
import { useProbabilityUpdating, type UpdatingSource } from './updating';
import { useProbabilityLayers } from './useProbabilityLayers';
import { readProbabilityView, saveProbabilityView } from './view';

/**
 * What the commander sees of the probability map, saved on this device (UC-C23), and how a change of the map shows.
 * Call it before the data is sent to the map.
 */
export function useProbabilityView(mapRef: RefObject<MapLibreMap | null>, ready: boolean, source: UpdatingSource) {
  const [view, setView] = useState<ProbabilityView>(readProbabilityView);
  const change = (next: ProbabilityView) => {
    setView(next);
    saveProbabilityView(next);
  };
  useProbabilityLayers(mapRef, ready, view);
  useProbabilityUpdating({ mapRef, ready, shown: view.heat, ...source });
  return { view, change };
}
