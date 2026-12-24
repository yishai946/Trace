import { themes, typography, type ThemeId } from '@trace/design';
import type { ExpressionSpecification, LayerSpecification } from '@maplibre/maplibre-gl-style-spec';
import { SOURCE } from '../data';
import { iconId } from '../icons';
import { lkpLayer } from './lkpLayer';
import { scanRouteLayers } from './scanRouteLayers';
import { sosLayers, sosTrackLayers } from './sosLayers';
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

/** Polygons, their covered cells and grid, and the LKP history. */
function areaLayers(c: ThemeColors, boldFont: string[], regularFont: string[]): LayerSpecification[] {
  const status: ExpressionSpecification = ['get', 'status'];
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
    {
      id: 'mission-polygon-fill',
      type: 'fill',
      source: SOURCE.polygons,
      paint: {
        'fill-color': ['match', status, 'active', c.accent, 'completed', c.success, c.warning],
        'fill-opacity': ['match', status, 'active', 0.18, 'completed', 0.12, 0],
      },
    },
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
        'line-width': ['case', ['get', 'selected'], 2.8, ['match', status, 'active', 2.2, 1.6]],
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
      },
      paint: { 'text-color': c.inkMuted, 'text-halo-color': c.mapHalo, 'text-halo-width': 1.5 },
    },
    {
      id: 'mission-polygon-label',
      type: 'symbol',
      source: SOURCE.polygons,
      layout: {
        // The area in square kilometers sits above the name and the coverage, in the muted ink.
        'text-field': ['format', ['get', 'area'], { 'text-color': c.inkMuted }, '\n', {}, ['get', 'label'], {}],
        'text-font': boldFont,
        'text-size': labelSize,
        'text-padding': 4,
      },
      paint: { 'text-color': c.ink, 'text-halo-color': c.surface, 'text-halo-width': 2.5 },
    },
  ];
}

/** The searchers on the map, with the SOS ring. */
function unitLayers(c: ThemeColors, boldFont: string[]): LayerSpecification[] {
  const state: ExpressionSpecification = ['get', 'state'];
  return [
    {
      id: 'mission-units-sos-ring',
      type: 'circle',
      source: SOURCE.units,
      filter: ['==', state, 'sos'],
      paint: {
        'circle-radius': 13,
        'circle-color': c.danger,
        'circle-opacity': 0.18,
        'circle-stroke-color': c.danger,
        'circle-stroke-width': 1.2,
      },
    },
    {
      id: 'mission-units',
      type: 'circle',
      source: SOURCE.units,
      paint: {
        'circle-radius': 5,
        'circle-color': ['match', state, 'warning', c.warning, 'sos', c.danger, c.accent],
        'circle-opacity': ['match', state, 'offline', 0, 1],
        'circle-stroke-color': ['match', state, 'offline', c.inkMuted, c.mapHalo],
        'circle-stroke-width': ['match', state, 'offline', 1.5, 2],
      },
    },
    {
      id: 'mission-units-label',
      type: 'symbol',
      source: SOURCE.units,
      layout: {
        'text-field': ['get', 'callsign'],
        'text-font': boldFont,
        'text-size': labelSize,
        'text-anchor': 'right',
        'text-offset': ['match', state, 'sos', ['literal', [-1.6, 0]], ['literal', [-0.8, 0]]],
        'text-allow-overlap': true,
      },
      paint: {
        'text-color': ['match', state, 'warning', c.warning, 'sos', c.danger, 'offline', c.inkMuted, c.ink],
        'text-halo-color': c.mapHalo,
        'text-halo-width': 1.5,
      },
    },
  ];
}

/** Reports, sightings, the rally point and the LKP. */
function pointLayers(themeId: ThemeId, c: ThemeColors, boldFont: string[], lkpLabel: boolean): LayerSpecification[] {
  return [
    // The point chosen in a list: a ring in the selection color, under the symbols so it frames them.
    {
      id: 'mission-highlight',
      type: 'circle',
      source: SOURCE.highlight,
      paint: {
        'circle-radius': 18,
        'circle-color': c.accent,
        'circle-opacity': 0.18,
        'circle-stroke-color': c.accent,
        'circle-stroke-width': 3,
      },
    },
    {
      id: 'mission-reports',
      type: 'symbol',
      source: SOURCE.reports,
      layout: {
        'icon-image': [
          'case',
          ['get', 'located'],
          iconId(themeId, 'located'),
          ['get', 'hazard'],
          iconId(themeId, 'hazard'),
          iconId(themeId, 'report'),
        ],
        'icon-allow-overlap': true,
        // The flag of a located report: its time, like the LKP label.
        'text-field': ['get', 'label'],
        'text-font': boldFont,
        'text-size': labelSize,
        'text-anchor': 'bottom',
        'text-offset': [0, -1.6],
        'text-allow-overlap': true,
      },
      paint: { 'text-color': c.mapHalo, 'text-halo-color': c.ink, 'text-halo-width': 3 },
    },
    {
      id: 'mission-sightings-suggest',
      type: 'symbol',
      source: SOURCE.sightings,
      filter: ['==', ['get', 'suggested'], true],
      layout: { 'icon-image': iconId(themeId, 'suggest'), 'icon-allow-overlap': true },
    },
    {
      id: 'mission-sightings',
      type: 'symbol',
      source: SOURCE.sightings,
      layout: {
        'icon-image': iconId(themeId, 'sighting'),
        'icon-allow-overlap': true,
        // The number and time; a suggested sighting also says so under it (MapSymbols tag).
        'text-field': [
          'case',
          ['get', 'suggested'],
          ['concat', ['get', 'label'], '\n', 'הצעה: נראה לאחרונה'],
          ['get', 'label'],
        ],
        'text-font': boldFont,
        'text-size': labelSize,
        // Opposite the LKP and callsign labels (which read to the left), so a sighting at the LKP point stays legible.
        'text-anchor': 'left',
        'text-offset': [1.2, 0],
        'text-allow-overlap': true,
      },
      paint: { 'text-color': c.ink, 'text-halo-color': c.surface, 'text-halo-width': 2.5 },
    },
    {
      id: 'mission-rally',
      type: 'symbol',
      source: SOURCE.rally,
      layout: { 'icon-image': iconId(themeId, 'rally'), 'icon-allow-overlap': true },
    },
    lkpLayer(themeId, c, boldFont, lkpLabel),
  ];
}

/** Mission overlays from the Trace Console MapSymbols guidelines. */
export function missionLayers(
  themeId: ThemeId,
  boldFont: string[],
  regularFont: string[],
  lkpLabel = true,
): LayerSpecification[] {
  const c = themes[themeId].color;
  return [
    ...areaLayers(c, boldFont, regularFont),
    ...scanRouteLayers(c, boldFont),
    ...sosTrackLayers(c),
    ...unitLayers(c, boldFont),
    ...sosLayers(c, boldFont),
    ...pointLayers(themeId, c, boldFont, lkpLabel),
  ];
}
