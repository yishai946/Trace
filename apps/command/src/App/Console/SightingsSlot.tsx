import type { Mission } from '@trace/schemas';
import { SightingsPage } from '../../pages/SightingsPage';
import type { ConsoleNav } from './useConsoleNav';
import type { SightingActions } from './useMissionActions';
import type { MissionData } from './useMissionData';

interface SightingsSlotProps {
  mission: Mission;
  data: MissionData;
  nav: ConsoleNav;
  actions: SightingActions;
}

/** The Sightings page with the mission's data and actions; adding a sighting opens the form on the map. */
export function SightingsSlot({ mission, data, nav, actions }: SightingsSlotProps) {
  const { sightings, lkps } = data;
  return (
    <SightingsPage
      mission={mission}
      sightings={sightings.data}
      lkps={lkps.data}
      loading={sightings.isPending || lkps.isPending}
      loadFailed={sightings.isError || lkps.isError}
      onRetry={() => {
        void sightings.refetch();
        void lkps.refetch();
      }}
      ended={actions.ended}
      canAdd={actions.canAdd}
      onAdd={nav.openAddSighting}
      onDecide={actions.onDecide}
      busy={actions.busy}
      error={actions.error}
    />
  );
}
