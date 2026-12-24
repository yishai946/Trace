import { typography } from '@trace/design';
import type { ExpressionSpecification, LayerSpecification } from '@maplibre/maplibre-gl-style-spec';
import { SOURCE } from '../data';
import type { ThemeColors } from './types';

const walked: ExpressionSpecification = ['get', 'walked'];
const ahead: ExpressionSpecification = ['!', walked];

/**
 * The scan routes of the open polygon (#605): an accent line on a halo casing, dashed while it is only a proposal,
 * with the searcher's callsign along it. The part a searcher already walked is muted, with no label (#606). Under the
 * units, so their dots stay readable.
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
      filter: ['all', ahead, ['!', ['get', 'draft']]],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': c.accent, 'line-width': 2 },
    },
    {
      id: 'mission-scan-route-walked',
      type: 'line',
      source: SOURCE.scanRoutes,
      filter: ['all', walked, ['!', ['get', 'draft']]],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': c.inkMuted, 'line-width': 2 },
    },
    {
      // A walked part of a route that is no longer current stays dashed, like the rest of it.
      id: 'mission-scan-route-walked-draft',
      type: 'line',
      source: SOURCE.scanRoutes,
      filter: ['all', walked, ['get', 'draft']],
      layout: { 'line-cap': 'butt', 'line-join': 'round' },
      paint: { 'line-color': c.inkMuted, 'line-width': 2, 'line-dasharray': [2, 1.5] },
    },
    {
      id: 'mission-scan-route-draft',
      type: 'line',
      source: SOURCE.scanRoutes,
      filter: ['all', ahead, ['get', 'draft']],
      layout: { 'line-cap': 'butt', 'line-join': 'round' },
      paint: { 'line-color': c.accent, 'line-width': 2, 'line-dasharray': [2, 1.5] },
    },
    {
      id: 'mission-scan-route-label',
      type: 'symbol',
      source: SOURCE.scanRoutes,
      filter: ahead,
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
