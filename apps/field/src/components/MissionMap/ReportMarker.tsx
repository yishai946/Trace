import { size, stroke, typography } from '@trace/design';
import { iconId, mapIcons, type MapReport } from '@trace/map';
import { Pressable, Text } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { loadMapLibre } from '../../map/provider';
import { useTheme } from '../../theme';
import { markerStyles as styles } from './markerStyles';
import { reportLabel } from './reportLabel';

const mapLibre = loadMapLibre();

interface ReportMarkerProps {
  report: MapReport;
  /** The report is open: drawn with a ring. */
  selected: boolean;
  onPress?: (id: string) => void;
}

/** A report on the map as a tappable symbol (UC-F11), with its time when it says the missing person was located. */
export function ReportMarker({ report, selected, onPress }: ReportMarkerProps) {
  const { themeId, theme } = useTheme();
  const icon = mapIcons(themeId)[iconId(themeId, report.located ? 'located' : report.hazard ? 'hazard' : 'report')];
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
        {report.located && report.time ? (
          <Text
            numberOfLines={1}
            style={[typography.mapLabel, styles.tag, { color: theme.color.ink, backgroundColor: theme.color.surface }]}
          >
            {report.time}
          </Text>
        ) : null}
      </Pressable>
    </mapLibre.Marker>
  );
}
