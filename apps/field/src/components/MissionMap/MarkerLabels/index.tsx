import { loadMapLibre, mapProvider } from '../../../map/provider';
import { useTheme } from '../../../theme';
import type { MissionMarker } from '../missionMarkers';
import { MARKER_SOURCE, markerFeatures, markerLayers } from './markerStyle';

const mapLibre = loadMapLibre();

/**
 * The markers' names, as labels of the map so MapLibre keeps them off each other and off the symbols at every zoom
 * (#738). A source of their own rather than part of the style: moving a marker must not load the style again.
 */
export function MarkerLabels({ markers }: { markers: MissionMarker[] }) {
  const { themeId } = useTheme();
  if (!mapLibre || !mapProvider) return null;
  const { GeoJSONSource, Layer } = mapLibre;
  return (
    <GeoJSONSource id={MARKER_SOURCE} data={markerFeatures(markers, themeId)}>
      {markerLayers(themeId, mapProvider.fonts.bold).map((layer) => (
        <Layer key={layer.id} {...layer} />
      ))}
    </GeoJSONSource>
  );
}
