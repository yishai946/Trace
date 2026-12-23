import type { MapProvider } from '@trace/map';
import type { Mission } from '@trace/schemas';
import type { MapFocus } from '../../map/MissionMap';
import { MissionControlSlot } from './MissionControlSlot';
import type { useEndLocated } from './useEndLocated';

interface CornerSlotsProps {
  mission: Mission;
  provider: MapProvider;
  control: ReturnType<typeof useEndLocated>;
  controlOpen: boolean;
  onPlaceFound: (focus: MapFocus) => void;
  onControlClose: () => void;
}

/** The panels that open in the map's corner from the app bar: the mission control (UC-C16). */
export function CornerSlots({ controlOpen, onControlClose, ...slot }: CornerSlotsProps) {
  const { mission, provider, control, onPlaceFound } = slot;
  return (
    <>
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
