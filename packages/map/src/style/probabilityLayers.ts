import type { ExpressionSpecification, LayerSpecification } from '@maplibre/maplibre-gl-style-spec';
import { typography } from '@trace/design';
import { SOURCE } from '../data';
import type { ThemeColors } from './types';

/** The areas not saved yet: a faint accent fill inside a dashed accent outline, numbered when they come from a split. */
export function draftAreaLayers(c: ThemeColors, boldFont: string[]): LayerSpecification[] {
  return [
    {
      id: 'mission-draft-area-fill',
      type: 'fill',
      source: SOURCE.draftArea,
      paint: { 'fill-color': c.accent, 'fill-opacity': ['case', ['==', ['get', 'selected'], true], 0.34, 0.14] },
    },
    {
      id: 'mission-draft-area-line',
      type: 'line',
      source: SOURCE.draftArea,
      paint: {
        'line-color': c.accent,
        'line-width': ['case', ['==', ['get', 'selected'], true], 4, 2.4],
        'line-dasharray': ['literal', [3, 2]],
      },
    },
    {
      id: 'mission-draft-area-label',
      type: 'symbol',
      source: SOURCE.draftAreaLabels,
      layout: { 'text-field': ['get', 'label'], 'text-font': boldFont, 'text-size': typography.mapLabel.fontSize },
      paint: { 'text-color': c.ink, 'text-halo-color': c.mapHalo, 'text-halo-width': 1.5 },
    },
  ];
}

export const PROBABILITY_LAYER = {
  heat: 'mission-probability',
  containment: 'mission-probability-containment',
  containmentCasing: 'mission-probability-containment-casing',
  label: 'mission-probability-label',
  patchFill: 'mission-probability-patch-fill',
  patchLine: 'mission-probability-patch-line',
} as const;

/** The filter of the area check's layers: the marked area, or none (no area has the id -1). */
export const patchFilter = (patch: number | null): ExpressionSpecification => ['==', ['get', 'patch'], patch ?? -1];

/** What the commander chose to see of the probability map (UC-C23), kept on their device. */
export interface ProbabilityView {
  /** The colored cells. */
  heat: boolean;
  /** The Containment lines, which stay readable with the heat off. */
  containment: boolean;
  /** How opaque the heat is, 0 to 1. */
  opacity: number;
}

export const defaultProbabilityView: ProbabilityView = { heat: true, containment: true, opacity: 0.55 };

/** The heat's opacity at the hottest cell, times the chosen opacity: a faint tail and a strong core. */
export const heatOpacity = (opacity: number): ExpressionSpecification => [
  'interpolate',
  ['linear'],
  ['get', 'heat'],
  0,
  0.04 * opacity,
  1,
  opacity,
];

const visibility = (shown: boolean) => (shown ? 'visible' : 'none');

/**
 * The probability map: cells colored by how likely they are, without steps, under the search areas and everything else
 * of the mission, and the Containment lines of 25, 50, 75 and 95% with their labels. The colors are those of the
 * theme: amber for a likely cell and the danger color for the most likely, apart from the coverage's blue to red.
 */
export function probabilityLayers(
  c: ThemeColors,
  boldFont: string[],
  view: ProbabilityView,
): { heat: LayerSpecification; lines: LayerSpecification[] } {
  return {
    heat: {
      id: PROBABILITY_LAYER.heat,
      type: 'fill',
      source: SOURCE.probability,
      layout: { visibility: visibility(view.heat) },
      paint: {
        'fill-antialias': false,
        'fill-color': ['interpolate', ['linear'], ['get', 'heat'], 0, c.warning, 0.5, c.warning, 1, c.danger],
        'fill-opacity': heatOpacity(view.opacity),
      },
    },
    lines: [
      {
        // A halo under the line, so that it reads on the satellite view and on both themes alike.
        id: PROBABILITY_LAYER.containmentCasing,
        type: 'line',
        source: SOURCE.probabilityContainment,
        layout: { visibility: visibility(view.containment), 'line-join': 'round' },
        paint: { 'line-color': c.mapHalo, 'line-width': 4.2, 'line-opacity': 0.85 },
      },
      {
        id: PROBABILITY_LAYER.containment,
        type: 'line',
        source: SOURCE.probabilityContainment,
        layout: { visibility: visibility(view.containment), 'line-join': 'round' },
        paint: { 'line-color': c.ink, 'line-width': 2, 'line-opacity': 1 },
      },
      {
        // The area under the pointer while checking an area: a faint fill and a stronger outline in the accent.
        id: PROBABILITY_LAYER.patchFill,
        type: 'fill',
        source: SOURCE.probability,
        filter: patchFilter(null),
        paint: { 'fill-antialias': false, 'fill-color': c.accent, 'fill-opacity': 0.2 },
      },
      {
        id: PROBABILITY_LAYER.patchLine,
        type: 'line',
        source: SOURCE.probabilityPatches,
        filter: patchFilter(null),
        layout: { 'line-join': 'round' },
        paint: { 'line-color': c.accent, 'line-width': 4, 'line-opacity': 1 },
      },
      {
        id: PROBABILITY_LAYER.label,
        type: 'symbol',
        source: SOURCE.probabilityLabels,
        layout: {
          visibility: visibility(view.containment),
          'text-field': ['get', 'label'],
          'text-font': boldFont,
          'text-size': typography.mapLabel.fontSize,
        },
        paint: { 'text-color': c.ink, 'text-halo-color': c.mapHalo, 'text-halo-width': 1.5 },
      },
    ],
  };
}
