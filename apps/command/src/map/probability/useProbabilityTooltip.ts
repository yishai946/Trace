import { patchFilter, PROBABILITY_LAYER } from '@trace/map';
import type { Map as MapLibreMap, MapLayerMouseEvent } from 'maplibre-gl';
import { useEffect, useState, type RefObject } from 'react';

/** What the pointer is over on the probability map: the area's total chance and size, and where on the map element. */
export interface HoveredCell {
  x: number;
  y: number;
  /** The probability the whole area holds, 0 to 1. */
  p: number;
  areaSquareMeters: number;
}

const asNumber = (value: unknown) => (typeof value === 'number' ? value : 0);

/**
 * The area of the probability map under the pointer, or one just tapped (a touch screen has no hover), while the
 * commander is inspecting: the cells between the same two Containment lines, marked on the map with a fill and an
 * outline. Null when inspecting is off, the heat is off or the pointer is elsewhere. While inspecting, the map's cursor
 * is a crosshair.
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
    const canvas = map.getCanvas();
    canvas.style.cursor = 'crosshair';
    let marked: number | null = null;
    const mark = (patch: number | null) => {
      if (patch === marked) return;
      marked = patch;
      const filter = patchFilter(patch);
      for (const id of [PROBABILITY_LAYER.patchFill, PROBABILITY_LAYER.patchLine]) {
        if (map.getLayer(id)) map.setFilter(id, filter);
      }
    };
    const over = (event: MapLayerMouseEvent) => {
      const props = event.features?.[0]?.properties;
      if (!props) return;
      mark(asNumber(props.patch));
      setHovered({
        x: event.point.x,
        y: event.point.y,
        p: asNumber(props.patchP),
        areaSquareMeters: asNumber(props.patchArea),
      });
    };
    const out = () => {
      mark(null);
      setHovered(null);
    };
    map.on('mousemove', PROBABILITY_LAYER.heat, over);
    map.on('click', PROBABILITY_LAYER.heat, over);
    map.on('mouseleave', PROBABILITY_LAYER.heat, out);
    return () => {
      map.off('mousemove', PROBABILITY_LAYER.heat, over);
      map.off('click', PROBABILITY_LAYER.heat, over);
      map.off('mouseleave', PROBABILITY_LAYER.heat, out);
      canvas.style.cursor = '';
      mark(null);
      setHovered(null);
    };
  }, [mapRef, ready, shown]);
  return hovered;
}
