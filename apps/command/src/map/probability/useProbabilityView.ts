import type { ProbabilityView } from '@trace/map';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { useState, type RefObject } from 'react';
import { useProbabilityLayers } from './useProbabilityLayers';
import { readProbabilityView, saveProbabilityView } from './view';

/** What the commander sees of the probability map, saved on this device (UC-C23). */
export function useProbabilityView(mapRef: RefObject<MapLibreMap | null>, ready: boolean) {
  const [view, setView] = useState<ProbabilityView>(readProbabilityView);
  const change = (next: ProbabilityView) => {
    setView(next);
    saveProbabilityView(next);
  };
  useProbabilityLayers(mapRef, ready, view);
  return { view, change };
}
