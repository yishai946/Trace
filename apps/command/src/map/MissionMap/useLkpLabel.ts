import type { LngLat } from '@trace/geo';
import { Marker, type Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, type RefObject } from 'react';
import styles from './MissionMap.module.css';

/** Space between the symbol and its label, and the least space kept to the edge of the screen. */
const GAP = 14;
const EDGE = 8;

/** Which side of the symbol the label reads on: the left, unless it would run past the left edge of the screen. */
export function labelSide(symbolX: number, labelWidth: number, screenWidth: number): 'left' | 'right' {
  if (symbolX - GAP - labelWidth >= EDGE) return 'left';
  // Only when the right side is clear as well; with neither fitting, the left (the usual) side stays.
  return symbolX + GAP + labelWidth <= screenWidth - EDGE ? 'right' : 'left';
}

/**
 * The text of a last-seen point (its time) as an HTML label beside the symbol that is moved to the other side of it
 * when the first side leaves the screen, so it is never cut. The style leaves this text out (`lkpLabel: false`).
 */
export function useLkpLabel(
  mapRef: RefObject<MapLibreMap | null>,
  ready: boolean,
  lkp: { position: LngLat; time?: string | null; past?: boolean } | null,
) {
  const lng = lkp?.position[0];
  const lat = lkp?.position[1];
  const time = lkp?.time ?? '';
  const past = lkp?.past ?? false;
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || lng === undefined || lat === undefined) return;
    const element = document.createElement('span');
    element.className = styles.lkpLabel ?? '';
    element.textContent = `נראה לאחרונה ${past ? 'קודם ' : ''}${time}`.trim();
    if (past) element.dataset.past = 'true';
    const marker = new Marker({ element, offset: [0, 0] }).setLngLat([lng, lat]).addTo(map);
    const place = () => {
      const width = element.offsetWidth;
      const { x } = map.project([lng, lat]);
      const side = labelSide(x, width, map.getContainer().clientWidth);
      const shift = GAP + width / 2;
      marker.setOffset([side === 'left' ? -shift : shift, 0]);
    };
    place();
    map.on('move', place);
    map.on('resize', place);
    return () => {
      map.off('move', place);
      map.off('resize', place);
      marker.remove();
    };
  }, [mapRef, ready, lng, lat, time, past]);
}
