import { spacing, themes, typography, type ThemeId } from '@trace/design';
import { iconId, mapIcons, type buildMapStyle } from '@trace/map';
import type { MissionMarker } from '../missionMarkers';

type MapStyle = ReturnType<typeof buildMapStyle>;
type Layer = MapStyle['layers'][number];
type SymbolLayer = Extract<Layer, { type: 'symbol' }>;
type Anchor = 'center' | 'top' | 'bottom' | 'left' | 'right';

const SOURCE = 'field-markers';
const POLYGON_LABEL = 'mission-polygon-label';
/** How far a polygon's name moves off the middle, in ems: three lines of it clear a point and its name. */
const POLYGON_OFFSET = 3;

/** The polygon names, one layer per side `labelShift` asks for, each free to move when its place is taken. */
function polygonLabels(base: SymbolLayer): Layer[] {
  const sides: [suffix: string, shift: string, anchors: Anchor[]][] = [
    ['', 'none', ['center', 'bottom', 'top', 'left', 'right']],
    ['-down', 'down', ['top', 'left', 'right', 'bottom']],
    ['-up', 'up', ['bottom', 'left', 'right', 'top']],
  ];
  const layout = { ...base.layout };
  delete layout['text-offset'];
  return sides.map(([suffix, shift, anchors]) => ({
    ...base,
    id: `${base.id}${suffix}`,
    filter: ['==', ['get', 'labelShift'], shift],
    layout: {
      ...layout,
      'text-variable-anchor': anchors,
      'text-radial-offset': POLYGON_OFFSET,
      'text-justify': 'auto',
    },
  }));
}

/** The names of the markers, moving to another side of their symbol when a symbol or a name is already there. */
function nameLayer(
  themeId: ThemeId,
  font: string[],
  { id, sighting, anchors }: { id: string; sighting: boolean; anchors: Anchor[] },
): Layer {
  const c = themes[themeId].color;
  return {
    id,
    type: 'symbol',
    source: SOURCE,
    filter: ['all', ['!=', ['get', 'label'], ''], ['==', ['get', 'sighting'], sighting]],
    layout: {
      'text-field': ['get', 'label'],
      'text-font': font,
      'text-size': typography.mapLabel.fontSize,
      'text-variable-anchor': anchors,
      'text-radial-offset': ['get', 'offset'],
      'text-justify': 'auto',
      'text-padding': 0,
      'symbol-sort-key': ['get', 'rank'],
    },
    paint: { 'text-color': c.ink, 'text-halo-color': c.surface, 'text-halo-width': 2.5 },
  };
}

/**
 * The room each marker's symbol takes. The markers are views over the map, which the map's labels know nothing about:
 * an unseen glyph of the symbol's size at each one is what makes every label keep off it.
 */
function obstacleLayer(font: string[]): Layer {
  return {
    id: 'field-marker-obstacle',
    type: 'symbol',
    source: SOURCE,
    layout: {
      'text-field': 'M',
      'text-font': font,
      'text-size': ['get', 'size'],
      'text-line-height': 1,
      'text-padding': 0,
      'text-allow-overlap': true,
    },
    paint: { 'text-opacity': 0 },
  };
}

/**
 * The style with the markers' names as map labels and the polygon names free to move, so MapLibre keeps the labels
 * off each other and off the symbols at every zoom (#738).
 */
export function withMarkerLabels(style: MapStyle, markers: MissionMarker[], themeId: ThemeId): MapStyle {
  const polygonLabel = style.layers.find((layer): layer is SymbolLayer => layer.id === POLYGON_LABEL);
  const font = polygonLabel?.layout?.['text-font'];
  if (!polygonLabel || !Array.isArray(font)) return style;
  const icons = mapIcons(themeId);
  const features = markers.map((marker, rank) => {
    const size = icons[iconId(themeId, marker.icon)]?.size ?? 0;
    return {
      type: 'Feature' as const,
      geometry: { type: 'Point' as const, coordinates: marker.position },
      properties: {
        label: marker.text,
        size,
        rank,
        sighting: marker.icon === 'sighting',
        offset: (size / 2 + spacing.space1) / typography.mapLabel.fontSize,
      },
    };
  });
  const fonts = font.flatMap((name: unknown) => (typeof name === 'string' ? [name] : []));
  return {
    ...style,
    sources: { ...style.sources, [SOURCE]: { type: 'geojson', data: { type: 'FeatureCollection', features } } },
    layers: [
      ...style.layers.flatMap((layer) => (layer === polygonLabel ? polygonLabels(polygonLabel) : [layer])),
      nameLayer(themeId, fonts, {
        id: 'field-marker-label',
        sighting: false,
        anchors: ['top', 'bottom', 'left', 'right'],
      }),
      nameLayer(themeId, fonts, {
        id: 'field-sighting-label',
        sighting: true,
        anchors: ['bottom', 'top', 'left', 'right'],
      }),
      obstacleLayer(fonts),
    ],
  };
}
