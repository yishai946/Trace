import { radius, size, stroke } from '@trace/design';
import { iconId, mapIcons, type MapReport } from '@trace/map';
import { Pressable, StyleSheet } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { loadMapLibre } from '../../map/provider';
import { useTheme } from '../../theme';
import { reportIcon } from './missionMarkers';
import { reportLabel } from './reportLabel';

const mapLibre = loadMapLibre();

interface ReportMarkerProps {
  report: MapReport;
  /** The report is open: drawn with a ring. */
  selected: boolean;
  onPress?: (id: string) => void;
}

/** A report on the map as a tappable symbol (UC-F11); a located report's time is a label of the map. */
export function ReportMarker({ report, selected, onPress }: ReportMarkerProps) {
  const { themeId, theme } = useTheme();
  const icon = mapIcons(themeId)[iconId(themeId, reportIcon(report))];
  if (!mapLibre || !icon) return null;
  return (
    <mapLibre.Marker id={`report-${report.id}`} lngLat={report.position}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={reportLabel(report)}
        accessibilityState={{ selected }}
        hitSlop={size.touchTarget / 2}
        onPress={() => onPress?.(report.id)}
        style={[styles.report, selected && { borderColor: theme.color.accent, borderWidth: stroke.strokeStrong }]}
      >
        <SvgXml xml={icon.svg} width={icon.size} height={icon.size} />
      </Pressable>
    </mapLibre.Marker>
  );
}

const styles = StyleSheet.create({
  report: { borderRadius: radius.radiusSm },
});
