import type { LngLat } from '@trace/geo';
import { iconId, mapIcons, type MapIconName } from '@trace/map';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { loadMapLibre } from '../../../map/provider';
import { useTheme } from '../../../theme';

const mapLibre = loadMapLibre();

/**
 * The symbol of one fixed point of the mission, centred on it. The style's symbol layers need raster images, which
 * MapLibre Native cannot make from the shared SVG symbols, so the few points a searcher sees are markers from the same
 * SVG. Their names are labels of the map (`markerLabels`), which keeps them off each other.
 */
export function PointMarker({ name, label, lngLat }: { name: MapIconName; label: string; lngLat: LngLat }) {
  const { themeId } = useTheme();
  const icon = mapIcons(themeId)[iconId(themeId, name)];
  if (!mapLibre || !icon) return null;
  return (
    <mapLibre.Marker id={name} lngLat={lngLat}>
      <View accessibilityRole="image" accessibilityLabel={label}>
        <SvgXml xml={icon.svg} width={icon.size} height={icon.size} />
      </View>
    </mapLibre.Marker>
  );
}
