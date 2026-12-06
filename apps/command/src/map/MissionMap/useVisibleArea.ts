import type { LngLatBox } from '@trace/geo';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, useRef, type RefObject } from 'react';

/** What the map shows now: the box on screen and the zoom. */
export interface VisibleArea {
  box: LngLatBox;
  zoom: number;
}

function visibleArea(map: MapLibreMap): VisibleArea {
  const bounds = map.getBounds();
  return {
    box: { west: bounds.getWest(), south: bounds.getSouth(), east: bounds.getEast(), north: bounds.getNorth() },
    zoom: map.getZoom(),
  };
}

/** Tells the caller what the map shows once it is ready and after each move, so it can draw only that part. */
export function useVisibleArea(
  mapRef: RefObject<MapLibreMap | null>,
  ready: boolean,
  onChange: ((area: VisibleArea) => void) | undefined,
) {
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const tell = () => onChangeRef.current?.(visibleArea(map));
    tell();
    map.on('moveend', tell);
    return () => {
      map.off('moveend', tell);
    };
  }, [mapRef, ready]);
}
