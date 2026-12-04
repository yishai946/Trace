import type { Mission, Sos } from '@trace/schemas';
import { useActiveSos } from '../../mission/missionQueries';
import { OtherMissionsSosDialog } from '../../mission/OtherMissionsSosDialog';
import { SosDialog } from '../../mission/SosDialog';
import { useActiveSosLive } from '../../realtime/useActiveSosLive';
import type { ConsoleNav } from './useConsoleNav';

/**
 * The windows that block every screen on an SOS (UC-C14): the open mission's own, and one for the SOS of the commander's
 * other missions, kept live over the commander's own channel and read across missions as a fallback.
 */
export function SosDialogs({
  shown,
  sos,
  missions,
  nav,
}: {
  shown: Mission | undefined;
  /** The open mission's SOS list. */
  sos: Sos[] | undefined;
  missions: Mission[] | undefined;
  nav: ConsoleNav;
}) {
  const active = useActiveSos();
  useActiveSosLive();
  const missionNames = Object.fromEntries((missions ?? []).map((m) => [m.id, m.name]));
  return (
    <>
      <SosDialog missionId={shown?.id} sos={shown ? sos : undefined} onOpen={nav.openSos} />
      <OtherMissionsSosDialog
        sos={active.data?.filter((s) => s.missionId !== shown?.id)}
        missionNames={missionNames}
        onOpen={(id) => {
          nav.openMission(id);
          nav.openSos();
        }}
      />
    </>
  );
}
