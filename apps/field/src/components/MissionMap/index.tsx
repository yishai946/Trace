import type { MapRef } from '@maplibre/maplibre-react-native';
import type { LngLat } from '@trace/geo';
import { buildMapStyle, ISRAEL_BOUNDS } from '@trace/map';
import { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { ownPolygonId, type MissionArea } from '../../mission/missionArea';
import { useTheme } from '../../theme';
import { loadMapLibre, mapProvider, mapTerrain as terrain } from '../../map/provider';
import { MapControls } from './MapControls';
import { MapUnavailable } from './MapUnavailable';
import { PointMarker } from './PointMarker';
import { ReportMarker } from './ReportMarker';
import { framePadding } from './framePadding';
import { MarkerLabels } from './MarkerLabels';
import { missionMarkers } from './missionMarkers';
import { withoutMarkerLayers } from './nativeStyle';
import { FOCUS_ZOOM, useMapFocus } from './mapFocus';
import { useCameraControls } from './useCameraControls';
import { useCenterOnMe } from './useCenterOnMe';
import { UserDot } from './UserDot';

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
  const { themeId } = useTheme();
  // The searcher's own polygon fills the first view; the rest of the mission is a pan away (#571).
  const framed = area.ownBounds ?? area.bounds;
  const view = useCameraControls(framed, controls, ownPolygonId(area), area.ownBounds);
  const { camera, showArea, lookElsewhere } = view;
  const { locateError, locating, showsUser, centerOnMe } = useCenterOnMe(camera, controls);
  const map = useRef<MapRef>(null);
  const focus = useMapFocus((s) => s.target);
  // A card over the map asked to see a point, e.g. the nearest point of the route (#1032). Only the mission
  // map moves: a map opened later to place a sighting must not start at a point asked for before it (#1139).
  useEffect(() => {
    if (!focus || !controls) return;
    lookElsewhere();
    camera.current?.easeTo({ center: focus.point, zoom: FOCUS_ZOOM, duration: 400 });
  }, [focus, camera, controls, lookElsewhere]);
  const markers = missionMarkers(area.data, marker);
  const mapStyle = useMemo(
    () => (provider ? withoutMarkerLayers(buildMapStyle({ themeId, provider, terrain, data: area.data })) : null),
    [themeId, area.data],
  );

  if (!mapLibre || !mapStyle) {
    return <MapUnavailable accessibilityLabel={accessibilityLabel} configured={!!mapLibre} />;
  }

  const { Camera, Map } = mapLibre;
  return (
    <View style={styles.fill} onLayout={view.onLayout}>
      <Map
        // MapLibre Native can draw the labels as black blocks after its style is swapped, so a theme change makes a
        // new map.
        key={themeId}
        ref={map}
        // On the mission map the sources open from the controls, so they are not covered.
        attribution={!controls}
        style={styles.fill}
        mapStyle={mapStyle}
        accessibilityLabel={accessibilityLabel}
        logo={false}
        compass={false}
        onRegionWillChange={(event) => {
          if (event.nativeEvent.userInteraction) lookElsewhere();
        }}
        onPress={onPressMap ? (event) => onPressMap(event.nativeEvent.lngLat) : undefined}
      >
        <Camera ref={camera} bounds={framed ?? ISRAEL_BOUNDS} padding={framePadding(controls)} duration={0} />
        {markers
          .filter(({ icon }) => icon === 'rally' || icon === 'lkp' || icon === 'sighting')
          .map((point) => (
            <PointMarker key={point.id} name={point.icon} label={point.text} lngLat={point.position} />
          ))}
        {area.data.reports.map((report) => (
          <ReportMarker
            key={report.id}
            report={report}
            reports={area.data.reports}
            selected={report.id === selectedReportId}
            onPress={onPressReport}
          />
        ))}
        <MarkerLabels markers={markers} />
        {showsUser ? <UserDot /> : null}
      </Map>
      {controls ? (
        <MapControls
          onCenterOnMe={() => {
            lookElsewhere();
            void centerOnMe();
          }}
          onShowArea={showArea}
          locating={locating}
          locateError={locateError}
          onAttribution={() => void map.current?.showAttribution()}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // The markers are views on the map that draw past its edges: clipped here, they stay out of the status bar.
  fill: { flex: 1, overflow: 'hidden' },
});
