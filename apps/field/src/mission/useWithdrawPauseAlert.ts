import { MISSION_PAUSED_MESSAGE } from '@trace/domain';
import { useEffect } from 'react';
import { useAlerts } from '../alerts';
import { useMission } from './queries';

/**
 * A mission that goes on ends the pause, so its "stop searching" message must not stay on screen (UC-C15). It follows
 * the mission itself, so a resume missed while the phone was offline withdraws it too.
 */
export function useWithdrawPauseAlert(): void {
  const active = useMission().data?.status === 'active';
  useEffect(() => {
    if (active) useAlerts.getState().dismissText(MISSION_PAUSED_MESSAGE);
  }, [active]);
}
