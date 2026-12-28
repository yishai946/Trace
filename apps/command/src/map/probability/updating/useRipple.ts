import { themes, type ThemeId } from '@trace/design';
import type { LngLat } from '@trace/geo';
import type { MapProbabilityCell } from '@trace/map';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, type RefObject } from 'react';
import { prefersReducedMotion } from '../../../hooks/prefersReducedMotion';
import { bandFeatures } from './bands';
import { addRipple, lightRipple, removeRipple } from './rippleLayers';
import { STILL_OPACITY, waveOpacity } from './wave';

interface RippleInput {
  mapRef: RefObject<MapLibreMap | null>;
  active: boolean;
  themeId: ThemeId;
  cells: MapProbabilityCell[] | undefined;
  origin: LngLat | null;
}

/**
 * A wave running over the probability cells out of the last known point, while `active`. With reduced motion the
 * cells are lit evenly instead. A change of the map's style drops the layers, so they are added again as needed.
 */
export function useRipple({ mapRef, active, themeId, cells, origin }: RippleInput) {
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !active || !cells?.length || !origin) return;
    const owner = mapRef;
    const features = bandFeatures(cells, origin);
    const still = prefersReducedMotion();
    const started = performance.now();
    let frame = 0;
    const draw = (now: number) => {
      // Not `isStyleLoaded`, which also waits for every tile: the layers only need the style itself.
      try {
        addRipple(map, features, themes[themeId].color.warning);
      } catch {
        // The style is still being swapped; the next frame tries again.
      }
      lightRipple(map, (band) => (still ? STILL_OPACITY : waveOpacity(band, now - started)));
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      // The map itself may be gone already, when its screen closes.
      if (owner.current) removeRipple(map);
    };
  }, [mapRef, active, themeId, cells, origin]);
}
