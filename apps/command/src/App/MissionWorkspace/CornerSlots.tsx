import type { MapProvider } from '@trace/map';
import type { Mission } from '@trace/schemas';
import type { MapFocus } from '../../map/MissionMap';
import { MissionControlSlot } from './MissionControlSlot';
import { RallyPointSlot } from './RallyPointSlot';
import type { useEndLocated } from './useEndLocated';
import type { useRallyPointEdit } from './useRallyPointEdit';

interface CornerSlotsProps {
  mission: Mission;
  provider: MapProvider;
  rally: ReturnType<typeof useRallyPointEdit>;
  control: ReturnType<typeof useEndLocated>;
  rallyOpen: boolean;
  controlOpen: boolean;
  onPlaceFound: (focus: MapFocus) => void;
  onRallyClose: () => void;
  onControlClose: () => void;
}

/** The panels that open in the map's corner from the app bar: the rally point (UC-C05) and the mission control (UC-C16). */
export function CornerSlots({ rallyOpen, controlOpen, onRallyClose, onControlClose, ...slot }: CornerSlotsProps) {
  const { mission, provider, rally, control, onPlaceFound } = slot;
  return (
    <>
      {rallyOpen && (
        <RallyPointSlot
          mission={mission}
          provider={provider}
          rally={rally}
          onPlaceFound={onPlaceFound}
          onClose={onRallyClose}
        />
      )}
      {controlOpen && (
        <MissionControlSlot
          mission={mission}
          provider={provider}
          control={control}
          onPlaceFound={onPlaceFound}
          onClose={onControlClose}
        />
      )}
    </>
  );
}
