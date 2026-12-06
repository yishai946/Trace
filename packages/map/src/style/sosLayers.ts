import { typography } from '@trace/design';
import type { LayerSpecification } from '@maplibre/maplibre-gl-style-spec';
import { SOURCE } from '../data';
import type { ThemeColors } from './types';

const labelSize = typography.mapLabel.fontSize;

/**
 * The route an open SOS's phone sent (decision 103), under the units so their dots stay readable; a halo casing keeps
 * the dashed danger line apart from the map in both themes.
 */
export function sosTrackLayers(c: ThemeColors): LayerSpecification[] {
  return [
    {
      id: 'mission-sos-track-casing',
      type: 'line',
      source: SOURCE.sosTracks,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': c.mapHalo, 'line-width': 4.5 },
    },
    {
      id: 'mission-sos-track',
      type: 'line',
      source: SOURCE.sosTracks,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': c.danger, 'line-width': 2.5, 'line-dasharray': [2, 1.5] },
    },
  ];
}

/** An open SOS: a red ring, a dot and its label, above the units. */
export function sosLayers(c: ThemeColors, boldFont: string[]): LayerSpecification[] {
  return [
    {
      id: 'mission-sos-ring',
      type: 'circle',
      source: SOURCE.sos,
      paint: {
        'circle-radius': 18,
        'circle-color': c.danger,
        'circle-opacity': 0.18,
        'circle-stroke-color': c.danger,
        'circle-stroke-width': 1.5,
      },
    },
    {
      id: 'mission-sos',
      type: 'circle',
      source: SOURCE.sos,
      paint: {
        'circle-radius': 6,
        'circle-color': c.danger,
        'circle-stroke-color': c.mapHalo,
        'circle-stroke-width': 2,
      },
    },
    {
      id: 'mission-sos-label',
      type: 'symbol',
      source: SOURCE.sos,
      layout: {
        'text-field': ['get', 'label'],
        'text-font': boldFont,
        'text-size': labelSize,
        // Below the symbol: a report flag at the same position sits above it.
        'text-anchor': 'top',
        'text-offset': [0, 1.8],
        'text-allow-overlap': true,
      },
      paint: { 'text-color': c.onDanger, 'text-halo-color': c.danger, 'text-halo-width': 3 },
    },
  ];
}
