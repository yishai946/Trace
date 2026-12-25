import { PROBABILITY_LAYER } from '@trace/map';
import type { Map as MapLibreMap, MapLayerMouseEvent } from 'maplibre-gl';
import { useEffect, useState, type RefObject } from 'react';

/** What the pointer is over on the probability map: the cell's numbers, and where on the map element. */
export interface HoveredCell {
  x: number;
  y: number;
  p: number;
  weight: number;
  estimate: boolean;
}

const asNumber = (value: unknown) => (typeof value === 'number' ? value : 0);

/**
 * The cell of the probability map under the pointer, or one just tapped (a touch screen has no hover). Null when the
 * heat is off or the pointer is elsewhere.
 */
export function useProbabilityTooltip(
  mapRef: RefObject<MapLibreMap | null>,
  ready: boolean,
  shown: boolean,
): HoveredCell | null {
  const [hovered, setHovered] = useState<HoveredCell | null>(null);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !shown) return;
    const over = (event: MapLayerMouseEvent) => {
      const props = event.features?.[0]?.properties;
      if (!props) return;
      setHovered({
        x: event.point.x,
        y: event.point.y,
        p: asNumber(props.p),
        weight: asNumber(props.weight),
        estimate: props.estimate === true,
      });
    };
    const out = () => setHovered(null);
    map.on('mousemove', PROBABILITY_LAYER.heat, over);
    map.on('click', PROBABILITY_LAYER.heat, over);
    map.on('mouseleave', PROBABILITY_LAYER.heat, out);
    return () => {
      map.off('mousemove', PROBABILITY_LAYER.heat, over);
      map.off('click', PROBABILITY_LAYER.heat, over);
      map.off('mouseleave', PROBABILITY_LAYER.heat, out);
      setHovered(null);
    };
  }, [mapRef, ready, shown]);
  return hovered;
}
