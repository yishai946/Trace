import { typography } from '@trace/design';
import type { LngLat } from '@trace/geo';
import { iconId, mapIcons, type MapIconName } from '@trace/map';
import { Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { loadMapLibre } from '../../map/provider';
import { useTheme } from '../../theme';
import { markerStyles as styles } from './markerStyles';

const mapLibre = loadMapLibre();

/**
 * One fixed point of the mission with its name. The style's symbol layers need raster images, which MapLibre Native
 * cannot make from the shared SVG symbols, so the few points a searcher sees are markers from the same SVG.
 */
export function PointMarker({ name, label, lngLat }: { name: MapIconName; label: string; lngLat: LngLat }) {
  const { themeId, theme } = useTheme();
  const icon = mapIcons(themeId)[iconId(themeId, name)];
  if (!mapLibre || !icon) return null;
  return (
    <mapLibre.Marker id={name} lngLat={lngLat}>
      {/* The sighting's name sits above its mark, so it does not cover the rally point's name under it. */}
      <View
        accessibilityRole="image"
        accessibilityLabel={label}
        style={[styles.symbol, name === 'sighting' && styles.labelAbove]}
      >
        <SvgXml xml={icon.svg} width={icon.size} height={icon.size} />
        <Text
          numberOfLines={1}
          style={[typography.mapLabel, styles.tag, { color: theme.color.ink, backgroundColor: theme.color.surface }]}
        >
          {label}
        </Text>
      </View>
    </mapLibre.Marker>
  );
}
