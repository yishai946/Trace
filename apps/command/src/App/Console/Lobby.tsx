import type { ThemeId } from '@trace/design';
import type { MapProvider } from '@trace/map';
import type { Mission } from '@trace/schemas';
import type { ReactNode } from 'react';
import { useMissionOverviews } from '../../mission/missionQueries';
import { MissionsPage } from '../../pages/MissionsPage';
import { Backdrop } from '../Backdrop';
import type { ConsoleNav } from './useConsoleNav';

interface LobbyProps {
  nav: ConsoleNav;
  /** The commander's missions, newest first. Undefined while loading. */
  missions: Mission[] | undefined;
  loadFailed: boolean;
  provider: MapProvider;
  themeId: ThemeId;
  phone: boolean;
  /** The end of the phone top bar of the mission list. */
  phoneBar: ReactNode;
}

/** The console with no mission open: the mission list over the map. Missions are created by an admin (UC-C02). */
export function Lobby({ nav, missions, loadFailed, provider, themeId, phone, phoneBar }: LobbyProps) {
  const overviews = useMissionOverviews(true);
  return (
    <>
      {!phone && <Backdrop provider={provider} themeId={themeId} veil="dense" />}
      <MissionsPage
        missions={missions}
        overviews={overviews.data}
        loadFailed={loadFailed}
        onOpen={nav.openMission}
        phoneBar={phoneBar}
      />
    </>
  );
}
