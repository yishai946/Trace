import type { Mission } from '@trace/schemas';
import { SightingsPage, type SightingsPageProps } from '../../pages/SightingsPage';
import type { ConsoleNav } from './useConsoleNav';
import type { SightingActions } from './useMissionActions';
import type { MissionData } from './useMissionData';

interface SightingsSlotProps {
  mission: Mission;
  data: MissionData;
  nav: ConsoleNav;
  actions: SightingActions;
  /** Centers the map on the current last-seen point; without it the page has no such button. */
  onShowLkp?: () => void;
  /** The phone layout: its top bar and the way back to the Reports screen. */
  phone?: SightingsPageProps['phone'];
}

/** The Sightings page with the mission's data and actions; adding a sighting opens the form on the map. */
export function SightingsSlot({ mission, data, nav, actions, onShowLkp, phone }: SightingsSlotProps) {
  const { sightings, lkps } = data;
  return (
    <SightingsPage
      mission={mission}
      sightings={sightings.data}
      lkps={lkps.data}
      // The sightings and the LKP load apart: a failed LKP does not hide the sightings that did load.
      loading={sightings.isPending}
      loadFailed={sightings.isError}
      onRetry={() => {
        void sightings.refetch();
        void lkps.refetch();
      }}
      ended={actions.ended}
      canAdd={actions.canAdd}
      onAdd={nav.openAddSighting}
      onShowLkp={onShowLkp}
      onDecide={actions.onDecide}
      phone={phone}
      busy={actions.busy}
      error={actions.error}
    />
  );
}
