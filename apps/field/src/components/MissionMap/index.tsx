import { radius, size, spacing, stroke, typography } from '@trace/design';
import type { LngLat } from '@trace/geo';
import { buildMapStyle, iconId, ISRAEL_BOUNDS, mapIcons, type MapIconName, type MapReport } from '@trace/map';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import type { MissionArea } from '../../mission/missionArea';
import { useTheme } from '../../theme';
import { loadMapLibre, mapProvider, mapTerrain as terrain } from '../../map/provider';
import { MapControls } from './MapControls';
import { reportLabel } from './reportLabel';
import { framePadding } from './framePadding';
import { withoutMarkerLayers } from './nativeStyle';
import { useCameraControls } from './useCameraControls';

const mapLibre = loadMapLibre();
const provider = mapProvider;

export interface MissionMapProps {
  area: MissionArea;
  /** One more point to show, such as the place of a sighting being reported (UC-F10). */
  marker?: { position: LngLat; label: string } | null;
  /** Called with the point the searcher taps on the map. */
  onPressMap?: (position: LngLat) => void;
  /** Called with the id of the report symbol the searcher taps (UC-F11). */
  onPressReport?: (id: string) => void;
  /** The report shown open, drawn with a ring. */
  selectedReportId?: string | null;
  /** Show the buttons that centre the map on the searcher or return it to the area. */
  controls?: boolean;
  /** The map's name for screen readers. */
  accessibilityLabel?: string;
}

/**
 * The mission map on Android and iOS: MapLibre Native with the shared Trace Console style (`@trace/map`), rebuilt
 * from the current theme so day and night switch the map with the rest of the app. Frames the mission area, or
 * Israel before the mission has polygons. Draws the reports in `area.data.reports` as tappable symbols (UC-F11).
 */
export function MissionMap({
  area,
  marker = null,
  onPressMap,
  onPressReport,
  selectedReportId = null,
  controls = false,
  accessibilityLabel = 'מפת המסע',
}: MissionMapProps) {
  const { themeId, theme } = useTheme();
  const { camera, locateError, showArea, centerOnMe } = useCameraControls(area.bounds, controls);
  const mapStyle = useMemo(
    () => (provider ? withoutMarkerLayers(buildMapStyle({ themeId, provider, terrain, data: area.data })) : null),
    [themeId, area.data],
  );

  if (!mapLibre || !mapStyle) {
    return (
      <View
        accessibilityRole="image"
        accessibilityLabel={accessibilityLabel}
        style={[styles.fill, styles.notice, { backgroundColor: theme.color.mapGround }]}
      >
        <Text style={[typography.body, { color: theme.color.inkSecondary }]}>
          {mapLibre ? 'המפה לא מוגדרת: חסר EXPO_PUBLIC_MAPTILER_API_KEY' : 'המפה דורשת בילד פיתוח (לא Expo Go)'}
        </Text>
      </View>
    );
  }

  const { Camera, Map, Marker } = mapLibre;
  const icons = mapIcons(themeId);
  // The style's symbol layers need raster images, which MapLibre Native cannot make from the shared SVG symbols.
  // The few fixed points a searcher sees are drawn as markers from the same SVG instead.
  const symbol = (name: MapIconName, label: string, lngLat: LngLat) => {
    const icon = icons[iconId(themeId, name)];
    return icon ? (
      <Marker key={name} id={name} lngLat={lngLat}>
        <View accessibilityRole="image" accessibilityLabel={label} style={styles.symbol}>
          <SvgXml xml={icon.svg} width={icon.size} height={icon.size} />
          <Text
            numberOfLines={1}
            style={[typography.mapLabel, styles.tag, { color: theme.color.ink, backgroundColor: theme.color.surface }]}
          >
            {label}
          </Text>
        </View>
      </Marker>
    ) : null;
  };
  const reportSymbol = (report: MapReport) => {
    const icon = icons[iconId(themeId, report.located ? 'located' : report.hazard ? 'hazard' : 'report')];
    if (!icon) return null;
    const label = reportLabel(report);
    return (
      <Marker key={`report-${report.id}`} id={`report-${report.id}`} lngLat={report.position}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ selected: report.id === selectedReportId }}
          hitSlop={size.touchTarget / 2}
          onPress={() => onPressReport?.(report.id)}
          style={[
            styles.report,
            report.id === selectedReportId && {
              borderColor: theme.color.accent,
              borderWidth: stroke.strokeStrong,
            },
          ]}
        >
          <SvgXml xml={icon.svg} width={icon.size} height={icon.size} />
          {report.located && report.time ? (
            <Text
              numberOfLines={1}
              style={[
                typography.mapLabel,
                styles.tag,
                { color: theme.color.ink, backgroundColor: theme.color.surface },
              ]}
            >
              {report.time}
            </Text>
          ) : null}
        </Pressable>
      </Marker>
    );
  };
  return (
    <View style={styles.fill}>
      <Map
        style={styles.fill}
        mapStyle={mapStyle}
        accessibilityLabel={accessibilityLabel}
        logo={false}
        compass={false}
        onPress={onPressMap ? (event) => onPressMap(event.nativeEvent.lngLat) : undefined}
      >
        <Camera ref={camera} bounds={area.bounds ?? ISRAEL_BOUNDS} padding={framePadding(controls)} duration={0} />
        {area.data.rally ? symbol('rally', 'כינוס', area.data.rally) : null}
        {area.data.lkp
          ? symbol('lkp', `נראה לאחרונה ${area.data.lkp.time ?? ''}`.trim(), area.data.lkp.position)
          : null}
        {area.data.reports.map(reportSymbol)}
        {marker ? symbol('sighting', marker.label, marker.position) : null}
      </Map>
      {controls ? (
        <MapControls onCenterOnMe={() => void centerOnMe()} onShowArea={showArea} locateError={locateError} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  symbol: { alignItems: 'center', gap: spacing.space1 },
  report: { alignItems: 'center', gap: spacing.space1, borderRadius: radius.radiusSm },
  // A marker is measured before its text is laid out: without a fixed shrink the end of a label (the time) is cut.
  tag: { paddingHorizontal: spacing.space2, borderRadius: radius.radiusSm, overflow: 'hidden', flexShrink: 0 },
  notice: { alignItems: 'center', justifyContent: 'center', padding: spacing.space7 },
});
