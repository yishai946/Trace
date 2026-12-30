import type { ThemeId } from '@trace/design';
import type { MissionMapData } from '@trace/map';
import type { Map as MapLibreMap } from 'maplibre-gl';
import type { RefObject } from 'react';
import type { ProbabilityInfo } from '../info';
import { useCrossfade } from './useCrossfade';
import { useNewVersion } from './useNewVersion';
import { useRipple } from './useRipple';

export interface UpdatingSource {
  themeId: ThemeId;
  data: MissionMapData;
  info: ProbabilityInfo | undefined;
}

interface UpdatingInput extends UpdatingSource {
  mapRef: RefObject<MapLibreMap | null>;
  ready: boolean;
  /** The heat layer is on: with it off there is nothing to animate. */
  shown: boolean;
}

/**
 * Shows that the probability map changes, or that a split is calculated from it: a wave over its cells while a newer one is calculated, and once when it
 * arrives, and a fade from the old picture to the new one. Call it before the data is sent to the map.
 */
export function useProbabilityUpdating({ mapRef, ready, themeId, data, info, shown }: UpdatingInput) {
  const arrived = useNewVersion(info?.version ?? null);
  useCrossfade(mapRef, ready, data.probability);
  useRipple({
    mapRef,
    active: ready && shown && (!!info?.updating || !!info?.splitting || arrived),
    themeId,
    cells: data.probability?.cells,
    origin: info?.origin ?? null,
  });
}
