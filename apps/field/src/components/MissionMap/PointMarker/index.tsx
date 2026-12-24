import { typography } from '@trace/design';
import type { LngLat } from '@trace/geo';
import { iconId, mapIcons, type MapIconName } from '@trace/map';
import { Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { loadMapLibre } from '../../../map/provider';
import { useTheme } from '../../../theme';
import { markerStyles as styles } from '../markerStyles';

const mapLibre = loadMapLibre();

/**
 * One fixed point of the mission with its name. The style's symbol layers need raster images, which MapLibre Native
 * cannot make from the shared SVG symbols, so the few points a searcher sees are markers from the same SVG.
 */
export function PointMarker({ name, label, lngLat }: { name: MapIconName; label: string; lngLat: LngLat }) {
  const { themeId, theme } = useTheme();
  const icon = mapIcons(themeId)[iconId(themeId, name)];
  if (!mapLibre || !icon) return null;
  // The symbol sits exactly on the point and the name hangs off it: above for the sighting, below for the others, so a
  // sighting at the rally point leaves both names readable.
  const above = name === 'sighting';
  return (
    <mapLibre.Marker
      id={name}
      lngLat={lngLat}
      anchor={above ? 'bottom' : 'top'}
      offset={[0, above ? icon.size / 2 : -icon.size / 2]}
    >
      <View accessibilityRole="image" accessibilityLabel={label} style={[styles.symbol, above && styles.labelAbove]}>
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
