import type { LayerSpecification } from '@maplibre/maplibre-gl-style-spec';
import { SOURCE } from '../data';

/**
 * Circle layers take no part in label collision, so a name would be drawn over a searcher's dot or the SOS ring. An
 * unseen glyph of each circle's size at its point makes the labels that may move or hide keep off it (#774). MapLibre
 * places the labels of the last layer first, so these go on top.
 */
export function pointObstacleLayers(font: string[]): LayerSpecification[] {
  const circles = [
    // Each circle's diameter with its stroke, in pixels.
    { id: 'mission-units-obstacle', source: SOURCE.units, size: 14 },
    { id: 'mission-sos-obstacle', source: SOURCE.sos, size: 36 },
  ];
  return circles.map(({ id, source, size }) => ({
    id,
    type: 'symbol',
    source,
    layout: {
      'text-field': 'M',
      'text-font': font,
      'text-size': size,
      'text-line-height': 1,
      'text-padding': 0,
      'text-allow-overlap': true,
    },
    paint: { 'text-opacity': 0 },
  }));
}
