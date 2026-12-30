import { typography, type ThemeId } from '@trace/design';
import type { LayerSpecification } from '@maplibre/maplibre-gl-style-spec';
import { SOURCE } from '../data';
import { iconId } from '../icons';
import type { ThemeColors } from './types';

/** Earlier last-seen points: a symbol only. The web map writes the time of the one clicked (`useLkpPick` in Command). */
export function lkpHistoryLayer(themeId: ThemeId): LayerSpecification {
  return {
    id: 'mission-lkp-history',
    type: 'symbol',
    source: SOURCE.lkpHistory,
    // Its wide, mostly empty image must not push away the names of the areas.
    layout: { 'icon-image': iconId(themeId, 'lkp-past'), 'icon-allow-overlap': true, 'icon-ignore-placement': true },
  };
}

/**
 * The last-seen point. Its text (the time) reads to the left of the symbol, always shown; the web map leaves it out
 * (`lkpLabel` false) and draws it as an HTML label that moves to the other side at the screen edge.
 */
export function lkpLayer(themeId: ThemeId, c: ThemeColors, boldFont: string[], lkpLabel: boolean): LayerSpecification {
  return {
    id: 'mission-lkp',
    type: 'symbol',
    source: SOURCE.lkp,
    layout: {
      'icon-image': iconId(themeId, 'lkp'),
      'icon-allow-overlap': true,
      ...(lkpLabel
        ? {
            'text-field': ['get', 'label'],
            'text-font': boldFont,
            'text-size': typography.mapLabel.fontSize,
            'text-anchor': 'right',
            'text-offset': [-1.6, 0],
            'text-allow-overlap': true,
          }
        : {}),
    },
    paint: { 'text-color': c.mapHalo, 'text-halo-color': c.ink, 'text-halo-width': 3 },
  };
}
