import { typography } from '@trace/design';
import type { LayerSpecification } from '@maplibre/maplibre-gl-style-spec';
import { SOURCE } from '../data';
import type { ThemeColors } from './types';

/** The polygon's area in square kilometers, small and muted, just above its two-line name and coverage label. */
export function polygonAreaLayer(c: ThemeColors, regularFont: string[]): LayerSpecification {
  return {
    id: 'mission-polygon-area',
    type: 'symbol',
    source: SOURCE.polygons,
    layout: {
      'text-field': ['get', 'area'],
      'text-font': regularFont,
      'text-size': typography.mapLabel.fontSize,
      'text-anchor': 'bottom',
      'text-offset': [0, -1.3],
      'text-padding': 4,
    },
    paint: { 'text-color': c.inkMuted, 'text-halo-color': c.surface, 'text-halo-width': 2.5 },
  };
}
