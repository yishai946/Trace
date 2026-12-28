import { PROBABILITY_LAYER } from '@trace/map';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { BANDS } from './bands';

export const RIPPLE = 'probability-ripple';
export const rippleLayer = (band: number) => `${RIPPLE}-${band}`;

const BAND_IDS = Array.from({ length: BANDS }, (_, band) => band);

/** Adds the wave's layers over the heat, under its lines. Does nothing when they are there. */
export function addRipple(map: MapLibreMap, data: GeoJSON.FeatureCollection, color: string) {
  if (map.getSource(RIPPLE)) return;
  map.addSource(RIPPLE, { type: 'geojson', data });
  const before = map.getLayer(PROBABILITY_LAYER.containmentCasing) ? PROBABILITY_LAYER.containmentCasing : undefined;
  for (const band of BAND_IDS) {
    map.addLayer(
      {
        id: rippleLayer(band),
        type: 'fill',
        source: RIPPLE,
        filter: ['==', ['get', 'band'], band],
        paint: {
          'fill-antialias': false,
          'fill-color': color,
          'fill-opacity': 0,
          'fill-opacity-transition': { duration: 0, delay: 0 },
        },
      },
      before,
    );
  }
}

export function lightRipple(map: MapLibreMap, opacityOf: (band: number) => number) {
  for (const band of BAND_IDS) {
    if (map.getLayer(rippleLayer(band))) map.setPaintProperty(rippleLayer(band), 'fill-opacity', opacityOf(band));
  }
}

export function removeRipple(map: MapLibreMap) {
  for (const band of BAND_IDS) if (map.getLayer(rippleLayer(band))) map.removeLayer(rippleLayer(band));
  if (map.getSource(RIPPLE)) map.removeSource(RIPPLE);
}
