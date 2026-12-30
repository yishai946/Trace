import { themes, typography, type ThemeId } from '@trace/design';
import type { ExpressionSpecification, LayerSpecification } from '@maplibre/maplibre-gl-style-spec';
import { SOURCE } from '../data';
import { iconId } from '../icons';
import { lkpHistoryLayer, lkpLayer } from './lkpLayer';
import { pointObstacleLayers } from './pointObstacleLayers';
import { areaLayers } from './areaLayers';
import { defaultProbabilityView, draftAreaLayers, probabilityLayers, type ProbabilityView } from './probabilityLayers';
import { scanRouteLayers } from './scanRouteLayers';
import { sosLayers, sosTrackLayers } from './sosLayers';
import type { ThemeColors } from './types';

const labelSize = typography.mapLabel.fontSize;

export { GRID_MIN_ZOOM, HEAT_FULL_VISITORS } from './areaLayers';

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
  fonts: { bold: string[]; regular: string[] },
  { lkpLabel = true, probability = defaultProbabilityView }: { lkpLabel?: boolean; probability?: ProbabilityView } = {},
): LayerSpecification[] {
  const { bold: boldFont } = fonts;
  const c = themes[themeId].color;
  const { heat, lines } = probabilityLayers(c, boldFont, probability);
  return [
    // The heat is the lowest of the mission's layers, under the search areas; its lines are over them.
    heat,
    ...areaLayers(c, boldFont),
    ...lines,
    ...draftAreaLayers(c, boldFont),
    // Over the areas and their labels, under everything that is happening now.
    lkpHistoryLayer(themeId),
    ...scanRouteLayers(c, boldFont),
    ...sosTrackLayers(c),
    ...unitLayers(c, boldFont),
    ...sosLayers(c, boldFont),
    ...pointLayers(themeId, c, boldFont, lkpLabel),
    ...pointObstacleLayers(boldFont),
  ];
}
