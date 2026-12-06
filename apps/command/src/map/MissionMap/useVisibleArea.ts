import type { LngLatBox } from '@trace/geo';
import { useEffect, useRef, type RefObject } from 'react';

/** What the map shows now: the box on screen and the zoom. */
export interface VisibleArea {
  box: LngLatBox;
  zoom: number;
  /** The 3D view is tilted, so the box reaches far toward the horizon. */
  tilted: boolean;
}

/** The part of the map the hook reads: a MapLibre map, or a stand-in in tests. */
export interface ViewedMap {
  getBounds(): { getWest(): number; getSouth(): number; getEast(): number; getNorth(): number };
  getZoom(): number;
  getPitch(): number;
  on(type: 'moveend' | 'resize', listener: () => void): unknown;
  off(type: 'moveend' | 'resize', listener: () => void): unknown;
}

function visibleArea(map: ViewedMap): VisibleArea {
  const bounds = map.getBounds();
  return {
    box: { west: bounds.getWest(), south: bounds.getSouth(), east: bounds.getEast(), north: bounds.getNorth() },
    zoom: map.getZoom(),
    tilted: map.getPitch() > 10,
  };
}

/** Tells the caller what the map shows once it is ready and after each move, so it can draw only that part. */
export function useVisibleArea(
  mapRef: RefObject<ViewedMap | null>,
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
    // A resize (a panel opening) changes the view without a move.
    map.on('moveend', tell);
    map.on('resize', tell);
    return () => {
      map.off('moveend', tell);
      map.off('resize', tell);
    };
  }, [mapRef, ready]);
}
