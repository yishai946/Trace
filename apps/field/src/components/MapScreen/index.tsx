import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { openScreen } from '../../navigation/navigate';
import { routes } from '../../navigation/routes';
import { useSession } from '../../state/session';
import { useWideWindow } from '../../orientation/useWideWindow';
import { useTheme } from '../../theme';
import { ActivityEnded } from '../ActivityEnded';
import { MapTopBar } from '../MapTopBar';
import { MissionMap } from '../MissionMap';
import { WaitingForAssignment } from '../WaitingForAssignment';
import { MapBanner } from './MapBanner';
import { MapButtons } from './MapButtons';
import { MapSheet } from './MapSheet';
import { RouteGuidanceCard } from './RouteGuidanceCard';
import { useMapArea } from './useMapArea';

/** Fm04 to Fm06: the mission on a full-screen map, with the searcher's actions in a sheet at the bottom. */
export function MapScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const wide = useWideWindow();
  const participation = useSession((s) => s.participation);
  const notice = useSession((s) => s.assignmentNotice);
  const { mission, missionStopped, polygons, assigned, area, polygonReports, locatedWaiting } = useMapArea();

  const missionPaused = mission.data?.status === 'paused';

  // Fm13: the participation ended (UC-C18); tracking already stopped with it.
  if (participation?.status === 'ended') {
    return (
      <ActivityEnded
        mission={mission.data}
        removed={notice?.kind === 'ended'}
        onJoinAgain={() => openScreen(router, routes.join)}
        onOpenMyMissions={() => openScreen(router, routes.myMissions)}
      />
    );
  }

  // Fm04: until the commander assigns a polygon, the searcher waits with the mission's basic information (UC-F02).
  if (mission.data && participation?.status === 'available') {
    return (
      <WaitingForAssignment
        mission={mission.data}
        participation={participation}
        notUpToDate={mission.notUpToDate}
        unassigned={notice?.kind === 'unassigned'}
        onOpenDetails={() => openScreen(router, routes.missingPerson)}
      />
    );
  }

  return (
    // The map starts under the status bar, not behind it.
    <SafeAreaView edges={['top']} style={[styles.fill, wide && styles.row, { backgroundColor: theme.color.surface }]}>
      <View style={styles.main}>
        <MapTopBar />
        {/* The map and what floats over it end where the sheet begins, so the sheet never covers them. */}
        <View style={styles.fill} testID="map-area">
          <MissionMap area={area} controls />
          <MapBanner
            polygons={polygons}
            locatedWaiting={locatedWaiting}
            missionLocated={mission.data?.status === 'ended_located'}
            missionStopped={missionStopped}
            missionPaused={missionPaused}
          />
          <RouteGuidanceCard />
          <MapButtons polygonReports={polygonReports} assigned={!!assigned} />
        </View>
      </View>
      <MapSheet
        assigned={assigned}
        polygons={polygons.data ?? []}
        hasMission={!!mission.data}
        missionPaused={missionPaused}
        missionEnded={mission.data?.status === 'ended_located' || missionStopped !== null}
        side={wide}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: 'row' },
  // Room for the bar, the banner, the map controls and the buttons over it also under an alert: the sheet scrolls instead.
  main: { flex: 1, minHeight: '40%' },
});
