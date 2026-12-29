import type { MapProvider } from '@trace/map';
import type { MissionPolygon, SessionUser } from '@trace/schemas';
import { useState } from 'react';
import styles from '../App.module.css';
import { useSignOut } from '../../auth';
import { ProfileMenu } from '../../components/ProfileMenu';
import { usePhoneLayout } from '../../hooks/usePhoneLayout';
import { geometryFocus } from '../../map/focusTargets';
import type { MapFocus } from '../../map/MissionMap';
import { useSettleExits } from '../../notifications/useSettleExits';
import { MAP_VIEWS } from '../../mission/MissionNav';
import { useMissions } from '../../mission/missionQueries';
import { phoneScreenOf } from '../../mission/phoneScreen';
import { useImportLegacySeen } from '../../mission/seenIds/useImportLegacySeen';
import { useMissionLive } from '../../realtime';
import { useTheme } from '../../theme/theme';
import { connectionOf, isOperational, useNetwork } from './connection';
import { Desktop } from './Desktop';
import { MapSlot } from './MapSlot';
import { PhoneMission } from './PhoneMission';
import { SosDialogs } from './SosDialogs';
import { useArrivalAlerts } from './useArrivalAlerts';
import { useConsoleNav } from './useConsoleNav';
import { useDesktopWithoutMore } from './useDesktopWithoutMore';
import { useConsoleNotifications } from './useConsoleNotifications';
import { useMessageSending, useReportActions, useSightingActions, useSosActions } from './useMissionActions';
import { useSearcherActions } from '../../mission/useSearcherActions';
import { useForgetMissingMission } from './useForgetMissingMission';
import { useMissionData } from './useMissionData';

/** The signed-in console: the mission list, a new mission, or the live map of the mission the commander opened. */
export function Console({ provider, user }: { provider: MapProvider; user: SessionUser }) {
  useImportLegacySeen();
  const { theme } = useTheme();
  const phone = usePhoneLayout();
  const signOut = useSignOut();
  const network = useNetwork();
  const missions = useMissions();
  const nav = useConsoleNav();
  const mission = missions.data?.find((m) => m.id === nav.openId);
  useForgetMissingMission(nav, missions.data);
  useDesktopWithoutMore(nav, phone);
  const missionId = mission?.id;
  const data = useMissionData(missionId, nav.view);
  const notifications = useConsoleNotifications(missionId, nav);
  useSettleExits(data.timeline.data, notifications.settleAll);
  const live = useMissionLive(missionId, notifications.onEvent);
  const operational = isOperational(network.connected, mission, live);
  const [focus, setFocus] = useState<MapFocus | null>(null);
  const reportActions = useReportActions(mission, operational);
  const searcherActions = useSearcherActions(mission, operational);
  const sosActions = useSosActions(mission, operational);
  const sightingActions = useSightingActions(mission, operational);
  const messageSending = useMessageSending(mission, operational);
  const connection = connectionOf(network, mission ? live : null);
  const arrivals = useArrivalAlerts(mission, data, nav, setFocus);
  const shared = {
    nav,
    provider,
    themeId: theme,
    data,
    connection,
    reportActions,
    sosActions,
    sightingActions,
    arrivals,
    notifications,
    onPlaceFound: setFocus,
  };
  const showSearcher = (participantId: string) => {
    nav.openSearcher(participantId);
    const position = data.participants.data?.find((p) => p.id === participantId)?.position;
    if (position) setFocus({ center: position });
  };
  const openPolygon = (polygon: MissionPolygon) => {
    nav.openPolygon(polygon.id);
    setFocus(geometryFocus(polygon.geometry));
  };

  // The phone shows the map under everything but its Reports, Messages and Timeline screens; the desktop only in the map view.
  const showMap = MAP_VIEWS.includes(nav.view) || (phone && phoneScreenOf(nav.view) === 'map');
  const workspace = mission && showMap && (
    <MapSlot
      nav={nav}
      provider={provider}
      themeId={theme}
      mission={mission}
      data={data}
      focus={focus}
      onPlaceFound={setFocus}
      operational={operational}
      alertOnMap={!phone}
      arrivals={arrivals}
    />
  );

  return (
    <main className={styles.screen}>
      {phone && mission ? (
        // The phone gets its own mission screen (Cm04). Its mission list and the new-mission screen use the desktop's.
        <PhoneMission
          {...shared}
          user={user}
          operational={operational}
          mission={mission}
          missions={missions.data ?? []}
          workspace={workspace}
          messageSending={messageSending}
          onOpenPolygon={openPolygon}
          account={{
            canSignOut: network.connected,
            signingOut: signOut.isPending,
            signOutFailed: signOut.isError,
            onSignOut: () => signOut.mutate(),
          }}
        />
      ) : (
        <Desktop
          {...shared}
          user={user}
          mission={mission}
          missions={missions.data}
          missionsFailed={missions.isError}
          workspace={workspace}
          operational={operational}
          phone={phone}
          onOpenPolygon={openPolygon}
          onShowSearcher={showSearcher}
          searcherActions={searcherActions}
          messageSending={messageSending}
          profileMenu={
            <ProfileMenu
              user={user}
              canSignOut={network.connected}
              signingOut={signOut.isPending}
              signOutFailed={signOut.isError}
              onSignOut={() => signOut.mutate()}
            />
          }
        />
      )}
      {/* On every screen: an SOS must not wait for the commander to look at the right one (UC-C14). */}
      <SosDialogs shown={mission} sos={data.sos.data} missions={missions.data} nav={nav} />
    </main>
  );
}
