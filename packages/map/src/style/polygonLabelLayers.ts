import { typography } from '@trace/design';
import type {
  ExpressionSpecification,
  LayerSpecification,
  SymbolLayerSpecification,
} from '@maplibre/maplibre-gl-style-spec';
import { SOURCE } from '../data';
import type { ThemeColors } from './types';

type Anchors = NonNullable<NonNullable<SymbolLayerSpecification['layout']>['text-variable-anchor']>;

/** How far a polygon's name moves when its middle is taken, and when `labelShift` asks for a side, in ems. */
const OFFSET = 2;
const SHIFT_OFFSET = 3.5;

const SIDES: { suffix: string; shift: string; offset: number; anchors: Anchors }[] = [
  { suffix: '', shift: 'none', offset: OFFSET, anchors: ['center', 'bottom', 'top', 'left', 'right'] },
  { suffix: '-down', shift: 'down', offset: SHIFT_OFFSET, anchors: ['top', 'bottom', 'left', 'right'] },
  { suffix: '-up', shift: 'up', offset: SHIFT_OFFSET, anchors: ['bottom', 'top', 'left', 'right'] },
];

/** The zoom from which an area's whole name is written, and not its number alone. */
const FULL_NAME_ZOOM = 14;

/** Whether the polygon is big enough on screen to hold a moved name; always, for one that hides no name. */
const HAS_ROOM: ExpressionSpecification = ['>=', ['zoom'], ['coalesce', ['get', 'nameRoomZoom'], 0]];

/**
 * Each polygon's area, name and coverage, in its middle. A polygon has one label, so where a symbol or another name
 * holds its place it moves to a free side instead of disappearing (#738, #766). A shifted name tries the other side of
 * the middle before the left and right, where it would leave the polygon (#780). One layer per `labelShift` side, and
 * one for a polygon with no room for a moved name (#781): its name stays in the middle, or is hidden while a symbol or
 * a name holds it. A shifted name has its middle taken, so it is hidden there outright.
 */
export function polygonLabelLayers(c: ThemeColors, boldFont: string[]): LayerSpecification[] {
  const text = (name: string): ExpressionSpecification => [
    'format',
    ['get', 'area'],
    { 'text-color': c.inkMuted },
    '\n',
    {},
    ['get', name],
    {},
  ];
  const layer = (
    suffix: string,
    filter: ExpressionSpecification,
    offset: number,
    anchors: Anchors,
  ): LayerSpecification => ({
    id: `mission-polygon-label${suffix}`,
    type: 'symbol',
    source: SOURCE.polygonLabels,
    filter,
    layout: {
      // The area in square kilometers sits above the name and the coverage, in the muted ink.
      'text-field': ['step', ['zoom'], text('shortLabel'), FULL_NAME_ZOOM, text('label')],
      'text-font': boldFont,
      'text-size': typography.mapLabel.fontSize,
      // Wide enough for an automatic name in two lines, not four.
      'text-max-width': 18,
      'text-padding': 4,
      'text-variable-anchor': anchors,
      'text-radial-offset': offset,
      'text-justify': 'auto',
      // Where labels collide, the viewer's own is the one that stays.
      'symbol-sort-key': ['match', ['get', 'emphasis'], 'mine', 0, 1],
    },
    paint: { 'text-color': c.ink, 'text-halo-color': c.surface, 'text-halo-width': 2.5 },
  });
  // MapLibre places the labels of the last layer first: the cramped names go under the roomy ones and give way.
  return [
    layer('-tight', ['all', ['==', ['get', 'labelShift'], 'none'], ['!', HAS_ROOM]], 0, ['center']),
    ...SIDES.map(({ suffix, shift, offset, anchors }) =>
      layer(suffix, ['all', ['==', ['get', 'labelShift'], shift], HAS_ROOM], offset, anchors),
    ),
  ];
}
