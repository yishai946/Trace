import { heatOpacity, PROBABILITY_LAYER, type ProbabilityView } from '@trace/map';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, type RefObject } from 'react';

const visibility = (shown: boolean) => (shown ? 'visible' : 'none');

/**
 * Applies what the commander chose to see of the probability map straight to its layers. A new style would send the
 * thousands of cells to the map again with every step of the opacity slider.
 */
export function useProbabilityLayers(mapRef: RefObject<MapLibreMap | null>, ready: boolean, view: ProbabilityView) {
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const set = (id: string, shown: boolean) => {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', visibility(shown));
    };
    set(PROBABILITY_LAYER.heat, view.heat);
    set(PROBABILITY_LAYER.containmentCasing, view.containment);
    set(PROBABILITY_LAYER.containment, view.containment);
    set(PROBABILITY_LAYER.label, view.containment);
    if (map.getLayer(PROBABILITY_LAYER.heat)) {
      map.setPaintProperty(PROBABILITY_LAYER.heat, 'fill-opacity', heatOpacity(view.opacity));
    }
  }, [mapRef, ready, view]);
}
