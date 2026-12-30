import { Redirect, useRouter } from 'expo-router';
import { ActivityIndicator } from 'react-native';
import { Button } from '../../components/Button';
import { MissingPersonDetails } from '../../components/MissingPersonDetails';
import { useMapFocus } from '../../components/MissionMap/mapFocus';
import { Screen } from '../../components/Screen';
import { canReportFinding } from '../../mission/canReportFinding';
import { useMission } from '../../mission/queries';
import { openScreen } from '../../navigation/navigate';
import { routes } from '../../navigation/routes';
import { useSession } from '../../state/session';
import { useTheme } from '../../theme';

/** The "הנעדר" tab: the missing person's details, read-only (UC-F04). */
export default function MissingPersonScreen() {
  const router = useRouter();
  const { color } = useTheme().theme;
  const mission = useMission();
  const focus = useMapFocus((s) => s.focus);
  const inMission = useSession((s) => !!s.token && !!s.missionId);
  const participation = useSession((s) => s.participation);

  // Without a mission there is nothing to load: the map says why (signed out, no mission, no server).
  if (!mission.data && (!inMission || mission.fetchStatus === 'idle') && !mission.isError) {
    return <Redirect href={routes.map} />;
  }
  if (mission.data) {
    const { lkp, status } = mission.data;
    // The mission map, and reporting from the field, are for a searcher with a polygon; one who waits has a status screen.
    const assigned = participation?.status === 'assigned';
    const canReport = assigned && canReportFinding(participation.taskStatus, status === 'paused');
    const showOnMap = () => {
      if (lkp) focus(lkp.position.coordinates);
      router.navigate(routes.map);
    };
    return (
      <MissingPersonDetails
        mission={mission.data}
        notUpToDate={mission.notUpToDate}
        onShowOnMap={assigned ? showOnMap : undefined}
        onReportSighting={canReport ? () => openScreen(router, routes.sighting) : undefined}
      />
    );
  }
  return (
    <Screen title="הנעדר" tabbed>
      {mission.isError ? (
        <Button label="נסה שוב" size="lg" block onPress={() => void mission.refetch()} />
      ) : (
        <ActivityIndicator color={color.inkMuted} accessibilityLabel="טוען" />
      )}
    </Screen>
  );
}
