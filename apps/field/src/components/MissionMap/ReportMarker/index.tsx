import { radius, size, stroke } from '@trace/design';
import { distanceMeters, type LngLat } from '@trace/geo';
import { iconId, mapIcons, type MapReport } from '@trace/map';
import { Pressable, StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { loadMapLibre } from '../../../map/provider';
import { useTheme } from '../../../theme';
import { reportIcon } from '../missionMarkers';
import { reportLabel } from '../reportLabel';

const mapLibre = loadMapLibre();

interface ReportMarkerProps {
  report: MapReport;
  /** Every report on the map, to tell which of two overlapping symbols was tapped. */
  reports?: MapReport[];
  /** The report is open: drawn with a ring. */
  selected: boolean;
  onPress?: (id: string) => void;
}

/** A report on the map as a tappable symbol (UC-F11); a located report's time is a label of the map. */
export function ReportMarker({ report, reports = [], selected, onPress }: ReportMarkerProps) {
  const { themeId, theme } = useTheme();
  const icon = mapIcons(themeId)[iconId(themeId, reportIcon(report))];
  if (!mapLibre || !icon) return null;
  const open = () => onPress?.(report.id);
  // The map hands a tap to the first marker whose box holds it, not to the symbol under the finger.
  const openTapped = (tapped?: LngLat) => {
    const far = (other: MapReport) => (tapped ? distanceMeters(tapped, other.position) : 0);
    onPress?.(reports.reduce((best, other) => (far(other) < far(best) ? other : best), report).id);
  };
  return (
    // On Android the map takes the tap and reports it on the marker: the view inside never gets it. The marker's
    // press area is its view's size, so the view is a whole touch target around the symbol.
    <mapLibre.Marker
      id={`report-${report.id}`}
      lngLat={report.position}
      onPress={(event) => openTapped(event?.nativeEvent.lngLat)}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={reportLabel(report)}
        accessibilityState={{ selected }}
        onPress={open}
        style={styles.target}
      >
        <View style={[styles.ring, selected && { borderColor: theme.color.accent, borderWidth: stroke.strokeStrong }]}>
          <SvgXml xml={icon.svg} width={icon.size} height={icon.size} />
        </View>
      </Pressable>
    </mapLibre.Marker>
  );
}

const styles = StyleSheet.create({
  target: { width: size.touchTarget, height: size.touchTarget, alignItems: 'center', justifyContent: 'center' },
  ring: { borderRadius: radius.radiusSm },
});
