import { spacing, themes, typography, type ThemeId } from '@trace/design';
import { iconId, mapIcons, type buildMapStyle } from '@trace/map';
import type { FeatureCollection } from 'geojson';
import type { MissionMarker } from '../missionMarkers';

type MapStyle = ReturnType<typeof buildMapStyle>;
type Layer = MapStyle['layers'][number];
type SymbolLayer = Extract<Layer, { type: 'symbol' }>;
type Anchor =
  'center' | 'top' | 'bottom' | 'left' | 'right' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

export const MARKER_SOURCE = 'field-markers';
const POLYGON_LABEL = 'mission-polygon-label';
/**
 * How far a name stands from its point, in ems. MapLibre pulls a name anchored above or below back by the glyphs'
 * baseline (7 of 24 units), which this gives back so the name clears its symbol.
 */
const BASELINE = 7 / 24;
/** How far a polygon's name moves when its middle is taken, and when `labelShift` asks for a side, in ems. */
const POLYGON_OFFSET = 2;
const SHIFT_OFFSET = 3.5;
/** A symbol's name tries these too when its four sides are taken. */
const CORNERS: Anchor[] = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];

/** The polygon names, one layer per side `labelShift` asks for, each free to move when its place is taken. */
function polygonLabels(base: SymbolLayer): Layer[] {
  const sides: [suffix: string, shift: string, offset: number, anchors: Anchor[]][] = [
    ['', 'none', POLYGON_OFFSET, ['center', 'bottom', 'top', 'left', 'right']],
    ['-down', 'down', SHIFT_OFFSET, ['top', 'left', 'right', 'bottom']],
    ['-up', 'up', SHIFT_OFFSET, ['bottom', 'left', 'right', 'top']],
  ];
  const layout = { ...base.layout };
  delete layout['text-offset'];
  return sides.map(([suffix, shift, offset, anchors]) => ({
    ...base,
    id: `${base.id}${suffix}`,
    filter: ['==', ['get', 'labelShift'], shift],
    layout: { ...layout, 'text-variable-anchor': anchors, 'text-radial-offset': offset, 'text-justify': 'auto' },
  }));
}

/** The style with the polygon names free to move off the markers and their names (#738). */
export function withFreePolygonLabels(style: MapStyle): MapStyle {
  return {
    ...style,
    layers: style.layers.flatMap((layer) =>
      layer.id === POLYGON_LABEL && layer.type === 'symbol' ? polygonLabels(layer) : [layer],
    ),
  };
}

/** The markers as map points, each with its name and the room its symbol takes. */
export function markerFeatures(markers: MissionMarker[], themeId: ThemeId): FeatureCollection {
  const icons = mapIcons(themeId);
  return {
    type: 'FeatureCollection',
    features: markers.map((marker, rank) => {
      const size = icons[iconId(themeId, marker.icon)]?.size ?? 0;
      return {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: marker.position },
        properties: {
          label: marker.text,
          size,
          rank,
          sighting: marker.icon === 'sighting',
          offset: (size / 2 + spacing.space1) / typography.mapLabel.fontSize + BASELINE,
        },
      };
    }),
  };
}

/** The names of the markers, moving to another side of their symbol when a symbol or a name is already there. */
function nameLayer(
  themeId: ThemeId,
  font: string[],
  { id, sighting, anchors }: { id: string; sighting: boolean; anchors: Anchor[] },
): SymbolLayer {
  const c = themes[themeId].color;
  return {
    id,
    type: 'symbol',
    source: MARKER_SOURCE,
    filter: ['all', ['!=', ['get', 'label'], ''], ['==', ['get', 'sighting'], sighting]],
    layout: {
      'text-field': ['get', 'label'],
      'text-font': font,
      'text-size': typography.mapLabel.fontSize,
      'text-variable-anchor': [...anchors, ...CORNERS],
      'text-radial-offset': ['get', 'offset'],
      'text-justify': 'auto',
      'text-padding': 0,
      'symbol-sort-key': ['get', 'rank'],
    },
    paint: { 'text-color': c.ink, 'text-halo-color': c.surface, 'text-halo-width': 2.5 },
  };
}

/**
 * The marker names, and the room each marker's symbol takes. The markers are views over the map, which the map's
 * labels know nothing about: an unseen glyph of the symbol's size at each one is what makes every label keep off it.
 * MapLibre places the labels of the last layer first, so the obstacles come last.
 */
export function markerLayers(themeId: ThemeId, font: string[]): SymbolLayer[] {
  return [
    nameLayer(themeId, font, {
      id: 'field-marker-label',
      sighting: false,
      anchors: ['top', 'bottom', 'left', 'right'],
    }),
    // The sighting's name stays above its point where it can, so one at the rally point reads apart from it.
    nameLayer(themeId, font, {
      id: 'field-sighting-label',
      sighting: true,
      anchors: ['bottom', 'top', 'left', 'right'],
    }),
    {
      id: 'field-marker-obstacle',
      type: 'symbol',
      source: MARKER_SOURCE,
      layout: {
        'text-field': 'M',
        'text-font': font,
        'text-size': ['get', 'size'],
        'text-line-height': 1,
        'text-padding': 0,
        'text-allow-overlap': true,
      },
      paint: { 'text-opacity': 0 },
    },
  ];
}
