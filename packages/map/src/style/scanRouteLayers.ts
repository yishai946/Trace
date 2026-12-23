import { typography } from '@trace/design';
import type { LayerSpecification } from '@maplibre/maplibre-gl-style-spec';
import { SOURCE } from '../data';
import type { ThemeColors } from './types';

/**
 * The scan routes of the open polygon (UC-C27): an accent line on a halo casing, dashed while it is only a proposal,
 * with the searcher's callsign along it. Under the units, so their dots stay readable.
 */
export function scanRouteLayers(c: ThemeColors, boldFont: string[]): LayerSpecification[] {
  return [
    {
      id: 'mission-scan-route-casing',
      type: 'line',
      source: SOURCE.scanRoutes,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': c.mapHalo, 'line-width': 4 },
    },
    {
      id: 'mission-scan-route',
      type: 'line',
      source: SOURCE.scanRoutes,
      filter: ['!', ['get', 'draft']],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': c.accent, 'line-width': 2 },
    },
    {
      id: 'mission-scan-route-draft',
      type: 'line',
      source: SOURCE.scanRoutes,
      filter: ['get', 'draft'],
      layout: { 'line-cap': 'butt', 'line-join': 'round' },
      paint: { 'line-color': c.accent, 'line-width': 2, 'line-dasharray': [2, 1.5] },
    },
    {
      id: 'mission-scan-route-label',
      type: 'symbol',
      source: SOURCE.scanRoutes,
      layout: {
        'symbol-placement': 'line',
        'symbol-spacing': 200,
        'text-field': ['get', 'label'],
        'text-font': boldFont,
        'text-size': typography.mapLabel.fontSize,
      },
      paint: { 'text-color': c.accent, 'text-halo-color': c.mapHalo, 'text-halo-width': 1.5 },
    },
  ];
}
