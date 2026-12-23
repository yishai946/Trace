import type { LngLat } from '@trace/geo';
import { Marker, type Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, type RefObject } from 'react';
import { formatLength, measureLine, measureSegments } from '../measure';
import { createMeasureTotal } from './measureTotal';
import styles from './MissionMap.module.css';

interface MeasureLabelsInput {
  mapRef: RefObject<MapLibreMap | null>;
  ready: boolean;
  /** The measuring line's committed points. */
  points: readonly LngLat[];
  /** The line was finished and stays on the map: its total opens a tooltip that deletes it. */
  kept: boolean;
  onDelete: () => void;
}

/**
 * The lengths on the measuring line: a small label on each leg, and, once the line is finished, a total at its end whose
 * tooltip deletes the line.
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
    const end = points.length > 1 ? points[points.length - 1] : undefined;
    const total =
      kept && end
        ? createMeasureTotal({
            length: formatLength(measureLine(points).total),
            onDelete,
            container: () => map.getContainer(),
          })
        : null;
    if (total && end) {
      markers.push(new Marker({ element: total.element, anchor: 'bottom', offset: [0, -8] }).setLngLat(end).addTo(map));
    }
    return () => {
      total?.dispose();
      markers.forEach((marker) => marker.remove());
    };
  }, [mapRef, ready, points, kept, onDelete]);
}
