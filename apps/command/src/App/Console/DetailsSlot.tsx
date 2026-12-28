import type { ThemeId } from '@trace/design';
import type { MapProvider } from '@trace/map';
import type { Mission, SessionUser } from '@trace/schemas';
import { RallyPointSection } from '../../mission/RallyPointCard/RallyPointSection';
import { MissionControlPanel } from '../../mission/MissionControlPanel';
import { MissionDetailsPage } from '../../pages/MissionDetailsPage';
import { useEndLocated } from '../MissionWorkspace/useEndLocated';
import type { ConsoleNav } from './useConsoleNav';
import type { MissionData } from './useMissionData';

interface DetailsSlotProps {
  mission: Mission;
  user: SessionUser;
  data: MissionData;
  nav: ConsoleNav;
  provider: MapProvider;
  themeId: ThemeId;
  /** Connected, and the open mission is live: the details can be saved. */
  operational: boolean;
  /** On the phone, which has no Timeline screen, the page offers no link to it. */
  phone?: boolean;
}

/** The views the mission details page answers: the join code (UC-C02) and the mission control (UC-C16) are parts of it. */
const DETAILS_VIEWS = ['details', 'join', 'control'];

/** Up to 1100 px the side column (with the mission control) is shown above the form: focusing the form would scroll it away. */
const isNarrowWindow = () => typeof window.matchMedia === 'function' && window.matchMedia('(width <= 1100px)').matches;

/**
 * The mission details page (UC-C03) with the join code (UC-C02) and the mission control, where the commander pauses
 * and ends the mission (UC-C15 to UC-C17), beside it. The control has no map here, so the place is searched or typed.
 */
export function DetailsSlot({ mission, user, data, nav, provider, themeId, operational, phone }: DetailsSlotProps) {
  const control = useEndLocated(mission, operational);
  if (!DETAILS_VIEWS.includes(nav.view)) return null;
  return (
    <MissionDetailsPage
      key={`details-${mission.id}`}
      mission={mission}
      commanderName={user.name}
      searcherCount={(data.participants.data ?? []).filter((p) => p.status !== 'ended').length}
      online={operational}
      changes={{
        events: data.timeline.data,
        loadFailed: data.timeline.isError,
        onRetry: () => void data.timeline.refetch(),
      }}
      onOpenTimeline={phone ? undefined : () => nav.setView('timeline')}
      focusName={nav.view !== 'control' && !isNarrowWindow()}
      map={{ provider, themeId }}
      rally={<RallyPointSection mission={mission} provider={provider} themeId={themeId} online={operational} />}
      control={
        <MissionControlPanel
          focusPause={nav.view === 'control'}
          mission={mission}
          provider={provider}
          point={control.point}
          mode={control.mode}
          onModeChange={control.setMode}
          onPoint={control.setPoint}
          onWayChange={control.setWay}
          onPlaceFound={() => undefined}
          busy={control.busy}
          error={control.error}
          offline={control.offline}
          inField={control.inField}
          sosActive={control.sosActive}
          onEnd={control.end}
          onStop={control.stop}
          onPause={control.pause}
          onResume={control.resume}
          onEdit={control.clearError}
        />
      }
    />
  );
}
