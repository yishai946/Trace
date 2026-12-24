import type { ThemeId } from '@trace/design';
import type { LngLat } from '@trace/geo';
import { buildMapStyle, type MissionMapData } from '@trace/map';
import { useMemo } from 'react';
import { mapProvider, mapTerrain as terrain } from '../../map/provider';
import { withMarkerLabels } from './markerLabels';
import { missionMarkers } from './missionMarkers';
import { withoutMarkerLayers } from './nativeStyle';

/** The mission map's markers and the style around them; the style is null while the build has no map provider. */
export function useMarkedStyle(
  themeId: ThemeId,
  data: MissionMapData,
  sighting: { position: LngLat; label: string } | null,
) {
  // By value: callers make a new object on every render, and a new style redraws the map.
  const [lng, lat] = sighting?.position ?? [];
  const label = sighting?.label ?? '';
  const markers = useMemo(
    () => missionMarkers(data, lng === undefined || lat === undefined ? null : { position: [lng, lat], label }),
    [data, lng, lat, label],
  );
  const mapStyle = useMemo(() => {
    if (!mapProvider) return null;
    const style = withoutMarkerLayers(buildMapStyle({ themeId, provider: mapProvider, terrain, data }));
    return withMarkerLabels(style, markers, themeId);
  }, [themeId, data, markers]);
  return { markers, mapStyle };
}
