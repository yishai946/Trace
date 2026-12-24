import { typography } from '@trace/design';
import type { ExpressionSpecification, LayerSpecification } from '@maplibre/maplibre-gl-style-spec';
import { SOURCE } from '../data';
import type { ThemeColors } from './types';

const labelSize = typography.mapLabel.fontSize;

/** The covered cells are drawn one by one from this zoom (a 6 m cell is about 6 px); merged into coarse cells below. */
const DETAIL_MIN_ZOOM = 16;
/**
 * The empty grid is drawn from this zoom, where a cell is about 25 px and a full screen holds a few thousand: below it,
 * it would only be noise and too many cells.
 */
export const GRID_MIN_ZOOM = 18;
/** From this many different searchers in a cell, it is fully red. */
export const HEAT_FULL_VISITORS = 4;

/** Each polygon's area, name and coverage, in its middle. */
function polygonLabelLayer(c: ThemeColors, boldFont: string[]): LayerSpecification {
  return {
    id: 'mission-polygon-label',
    type: 'symbol',
    source: SOURCE.polygonLabels,
    layout: {
      // The area in square kilometers sits above the name and the coverage, in the muted ink.
      'text-field': ['format', ['get', 'area'], { 'text-color': c.inkMuted }, '\n', {}, ['get', 'label'], {}],
      'text-font': boldFont,
      'text-size': labelSize,
      'text-padding': 4,
      // In ems: three lines of label clear a point and its name.
      'text-offset': [
        'match',
        ['get', 'labelShift'],
        'down',
        ['literal', [0, 3]],
        'up',
        ['literal', [0, -3]],
        ['literal', [0, 0]],
      ],
      // Where labels collide, the viewer's own is the one that stays.
      'symbol-sort-key': ['match', ['get', 'emphasis'], 'mine', 0, 1],
    },
    paint: { 'text-color': c.ink, 'text-halo-color': c.surface, 'text-halo-width': 2.5 },
  };
}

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
      'fill-opacity': [
        'match',
        emphasis,
        'mine',
        0.28,
        'other',
        0.2,
        ['match', status, 'active', 0.18, 'completed', 0.12, 0],
      ],
    },
  };
}

/** Polygons, their covered cells and grid, and the LKP history. */
export function areaLayers(c: ThemeColors, boldFont: string[], regularFont: string[]): LayerSpecification[] {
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
          ['case', ['get', 'selected'], 2.8, ['match', status, 'active', 2.2, 1.6]],
        ],
        'line-dasharray': ['match', status, 'unassigned', ['literal', [5, 4]], ['literal', [1, 0]]],
      },
    },
    {
      id: 'mission-lkp-history',
      type: 'circle',
      source: SOURCE.lkpHistory,
      paint: {
        'circle-radius': 3.5,
        'circle-color': c.mapGround,
        'circle-opacity': 0,
        'circle-stroke-color': c.inkFaint,
        'circle-stroke-width': 1.2,
      },
    },
    {
      id: 'mission-lkp-history-label',
      type: 'symbol',
      source: SOURCE.lkpHistory,
      layout: {
        'text-field': ['get', 'label'],
        'text-font': regularFont,
        'text-size': labelSize,
        'text-anchor': 'left',
        'text-offset': [0.8, 0],
        // In ems: a time with its date stays on one line instead of breaking inside the date.
        'text-max-width': 30,
      },
      paint: { 'text-color': c.inkMuted, 'text-halo-color': c.mapHalo, 'text-halo-width': 1.5 },
    },
    polygonLabelLayer(c, boldFont),
  ];
}
