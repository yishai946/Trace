import { useEffect } from 'react';
import type { MapProvider } from '@trace/map';
import type { Mission } from '@trace/schemas';
import styles from '../App.module.css';
import type { MapFocus } from '../../map/MissionMap';
import { MissionControlPanel } from '../../mission/MissionControlPanel';
import type { useEndLocated } from './useEndLocated';

interface MissionControlSlotProps {
  mission: Mission;
  provider: MapProvider;
  control: ReturnType<typeof useEndLocated>;
  onPlaceFound: (focus: MapFocus) => void;
  onClose: () => void;
}

/** The mission control panel in the corner of the map, where the commander ends the mission (UC-C16). */
export function MissionControlSlot({ mission, provider, control, onPlaceFound, onClose }: MissionControlSlotProps) {
  // The panel forgets its chosen way when it closes, so the found-at marker must not outlive it.
  const { setWay } = control;
  useEffect(() => () => setWay('stopped'), [setWay]);
  return (
    <div className={styles.rallyPanel}>
      <MissionControlPanel
        mission={mission}
        provider={provider}
        point={control.point}
        mode={control.mode}
        onModeChange={control.setMode}
        onPoint={control.setPoint}
        onWayChange={control.setWay}
        onPlaceFound={(place) => onPlaceFound({ center: place.center, bounds: place.bounds })}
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
        onClose={onClose}
      />
    </div>
  );
}
