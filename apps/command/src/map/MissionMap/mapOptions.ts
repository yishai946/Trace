import type { Bounds, LngLat } from '@trace/geo';
import type { MapOptions, StyleSpecification } from 'maplibre-gl';
import { FIT_BOUNDS_PADDING_PX } from './useMapSync';

/** How the mission map opens: the style, then the given bounds (which win) or centre and zoom. */
export function mapOptions(
  container: HTMLElement,
  style: StyleSpecification,
  initialView: { center: LngLat; zoom: number; bounds?: Bounds },
): MapOptions {
  return {
    container,
    style,
    center: initialView.center,
    zoom: initialView.zoom,
    ...(initialView.bounds
      ? { bounds: initialView.bounds, fitBoundsOptions: { padding: FIT_BOUNDS_PADDING_PX, maxZoom: 15 } }
      : {}),
    maxPitch: 70,
    attributionControl: { compact: true },
  };
}
