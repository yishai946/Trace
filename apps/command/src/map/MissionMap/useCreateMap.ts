import type { ThemeId } from '@trace/design';
import type { Bounds, LngLat } from '@trace/geo';
import { SATELLITE_SOURCE } from '@trace/map';
import type { StyleSpecification } from 'maplibre-gl';
import { Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, type Dispatch, type RefObject, type SetStateAction } from 'react';
import type { TerraDraw } from 'terra-draw';
import { preloadMapIcons, registerMapIcons } from '../icons';
import { createDraw } from './createDraw';
import { bindMapEvents } from './mapEvents';
import { mapOptions } from './mapOptions';

type MapEventRefs = Parameters<typeof bindMapEvents>[1];
type DrawRefs = Omit<Parameters<typeof createDraw>[2], 'editFeatureRef' | 'onEditChangeRef'>;

interface CreateMapInput {
  containerRef: RefObject<HTMLDivElement | null>;
  mapRef: { current: MapLibreMap | null };
  drawRef: { current: TerraDraw | null };
  setReady: Dispatch<SetStateAction<boolean>>;
  setCursor: Dispatch<SetStateAction<LngLat | null>>;
  themeId: ThemeId;
  initialView: { center: LngLat; zoom: number; bounds?: Bounds };
  style: () => StyleSpecification;
  /** The refs the map's events and Terra Draw read, with the edit refs Terra Draw is given. */
  refs: MapEventRefs & Pick<Parameters<typeof createDraw>[2], 'onEditChangeRef'>;
  /** Imagery that cannot load (provider or network) sends the map back to its base map. */
  onSatelliteErrorRef: RefObject<() => void>;
  drawCallbacks: DrawRefs;
}

/** Imagery that cannot load sends the map back to its base map. */
function onImageryError(map: MapLibreMap, fallBack: () => void) {
  map.on('error', (e) => {
    if ('sourceId' in e && e.sourceId === SATELLITE_SOURCE) fallBack();
  });
}

/** Creates the map and Terra Draw once, and takes them down when the component goes. */
export function useCreateMap({
  containerRef,
  mapRef,
  drawRef,
  setReady,
  setCursor,
  themeId,
  initialView,
  style,
  refs,
  onSatelliteErrorRef,
  drawCallbacks,
}: CreateMapInput) {
  useEffect(() => {
    let cancelled = false;
    let map: MapLibreMap | null = null;

    void preloadMapIcons().then(() => {
      if (cancelled || !containerRef.current) return;
      const created = new MapLibreMap(mapOptions(containerRef.current, style(), initialView));
      map = created;
      mapRef.current = created;
      registerMapIcons(created);

      bindMapEvents(created, refs, setCursor);
      onImageryError(created, () => onSatelliteErrorRef.current());

      created.once('load', () => {
        drawRef.current = createDraw(created, themeId, {
          editFeatureRef: refs.editFeatureRef,
          onEditChangeRef: refs.onEditChangeRef,
          ...drawCallbacks,
        });
        setReady(true);
      });
    });

    return () => {
      cancelled = true;
      drawRef.current?.stop();
      drawRef.current = null;
      map?.remove();
      mapRef.current = null;
    };
    // The map is created once; later prop changes are applied by the effects in the component.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- creating the map again on a prop change would reset it
  }, []);
}
