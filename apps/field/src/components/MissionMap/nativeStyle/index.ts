import type { buildMapStyle } from '@trace/map';

type MapStyle = ReturnType<typeof buildMapStyle>;

/**
 * The style's symbol layers whose points Field draws as markers instead (MapLibre Native cannot make the style's
 * raster icons from the shared SVG symbols, see `MissionMap`).
 */
const MARKER_LAYERS = new Set([
  'mission-reports',
  'mission-sightings',
  'mission-sightings-suggest',
  'mission-rally',
  'mission-lkp',
  'mission-lkp-history',
]);

/**
 * The style without those layers. Left in, each still draws its text with no icon (the last-seen time, a report's
 * time) next to the marker's own tag, so the label shows twice.
 */
export function withoutMarkerLayers(style: MapStyle): MapStyle {
  return { ...style, layers: style.layers.filter((layer) => !MARKER_LAYERS.has(layer.id)) };
}
