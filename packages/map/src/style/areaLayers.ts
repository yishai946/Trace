import type { ExpressionSpecification, LayerSpecification } from '@maplibre/maplibre-gl-style-spec';
import { SOURCE } from '../data';
import { polygonLabelLayers } from './polygonLabelLayers';
import type { ThemeColors } from './types';

/** The covered cells are drawn one by one from this zoom (a 6 m cell is about 6 px); merged into coarse cells below. */
const DETAIL_MIN_ZOOM = 16;
/**
 * The empty grid is drawn from this zoom, where a cell is about 25 px and a full screen holds a few thousand: below it,
 * it would only be noise and too many cells.
 */
export const GRID_MIN_ZOOM = 18;
/** From this many different searchers in a cell, it is fully red. */
export const HEAT_FULL_VISITORS = 4;

/**
 * A polygon's background, by status. In Field the viewer's own polygon stands out, and one they are not assigned to
 * gets a neutral background instead of a status color.
 */
function polygonFillLayer(c: ThemeColors): LayerSpecification {
  const status: ExpressionSpecification = ['get', 'status'];
  const emphasis: ExpressionSpecification = ['get', 'emphasis'];
  return {
    id: 'mission-polygon-fill',
    type: 'fill',
    source: SOURCE.polygons,
    paint: {
      'fill-color': [
        'match',
        emphasis,
        'other',
        c.inkMuted,
        ['match', status, 'active', c.accent, 'completed', c.success, c.warning],
      ],
      'fill-opacity': ['match', emphasis, 'mine', 0.28, 'other', 0.2, ['match', status, 'completed', 0.12, 0.18]],
    },
  };
}

/** Polygons, their covered cells and grid, and the LKP history. */
export function areaLayers(c: ThemeColors, boldFont: string[]): LayerSpecification[] {
  const status: ExpressionSpecification = ['get', 'status'];
  const emphasis: ExpressionSpecification = ['get', 'emphasis'];
  // One searcher: the polygon's color; the more different searchers passed through a cell, the redder it is.
  const heat: ExpressionSpecification = [
    'interpolate',
    ['linear'],
    ['get', 'visitors'],
    1,
    ['match', status, 'completed', c.success, c.accent],
    HEAT_FULL_VISITORS,
    c.danger,
  ];
  return [
    polygonFillLayer(c),
    {
      id: 'mission-coverage-coarse',
      type: 'fill',
      source: SOURCE.coverageCoarse,
      maxzoom: DETAIL_MIN_ZOOM,
      paint: {
        'fill-color': heat,
        // A coarse cell partly searched is fainter than one searched through.
        'fill-opacity': ['interpolate', ['linear'], ['get', 'share'], 0, 0.12, 1, 0.4],
      },
    },
    {
      id: 'mission-coverage',
      type: 'fill',
      source: SOURCE.coverage,
      minzoom: DETAIL_MIN_ZOOM,
      paint: { 'fill-color': heat, 'fill-opacity': 0.4 },
    },
    {
      // The open searcher's own cells, at every zoom: where they searched, in place of their route.
      id: 'mission-coverage-focus',
      type: 'line',
      source: SOURCE.coverageFocus,
      paint: { 'line-color': c.ink, 'line-width': 1.2 },
    },
    {
      id: 'mission-grid',
      type: 'line',
      source: SOURCE.grid,
      minzoom: GRID_MIN_ZOOM,
      paint: { 'line-color': c.inkFaint, 'line-width': 0.6, 'line-opacity': 0.5 },
    },
    {
      id: 'mission-polygon-line',
      type: 'line',
      source: SOURCE.polygons,
      paint: {
        'line-color': ['match', status, 'active', c.accent, 'completed', c.success, c.warning],
        'line-width': [
          'match',
          emphasis,
          'mine',
          4,
          'other',
          1.2,
          ['case', ['get', 'selected'], 2.8, ['match', status, 'completed', 1.6, 2.2]],
        ],
      },
    },
    ...polygonLabelLayers(c, boldFont),
  ];
}
