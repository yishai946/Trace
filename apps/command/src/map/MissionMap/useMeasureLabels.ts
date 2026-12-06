import type { LngLat } from '@trace/geo';
import { Marker, type Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, type RefObject } from 'react';
import { formatLength, measureLine, measureSegments } from '../measure';
import styles from './MissionMap.module.css';

interface MeasureLabelsInput {
  mapRef: RefObject<MapLibreMap | null>;
  ready: boolean;
  /** The measuring line's committed points. */
  points: readonly LngLat[];
  /** The line was finished and stays on the map: its total can be pressed to delete it. */
  kept: boolean;
  onDelete: () => void;
}

/**
 * The lengths on the measuring line: a small label on each leg, and, once the line is finished, a total at its end that
 * deletes the line when pressed.
 */
export function useMeasureLabels({ mapRef, ready, points, kept, onDelete }: MeasureLabelsInput) {
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const markers = measureSegments(points).map(({ at, meters }) => {
      const label = document.createElement('span');
      label.className = styles.legLabel ?? '';
      label.textContent = formatLength(meters);
      return new Marker({ element: label }).setLngLat(at).addTo(map);
    });
    const end = points[points.length - 1];
    if (kept && end && points.length > 1) {
      const total = document.createElement('button');
      total.type = 'button';
      total.className = styles.totalLabel ?? '';
      total.textContent = `סה״כ ${formatLength(measureLine(points).total)}`;
      total.title = 'מחק מד מרחק';
      total.setAttribute('aria-label', `מחק מד מרחק, סה״כ ${formatLength(measureLine(points).total)}`);
      total.addEventListener('click', onDelete);
      markers.push(new Marker({ element: total, anchor: 'bottom', offset: [0, -8] }).setLngLat(end).addTo(map));
    }
    return () => markers.forEach((marker) => marker.remove());
  }, [mapRef, ready, points, kept, onDelete]);
}
