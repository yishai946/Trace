import { useEffect, useState } from 'react';
import type { Mission } from '@trace/schemas';
import { readOpenMission } from './openMissionMemory';
import type { ConsoleNav } from './useConsoleNav';

/** A mission remembered across a refresh that is no longer in the commander's list (no access): back to the list. */
export function useForgetMissingMission(userId: string, nav: ConsoleNav, missions: Mission[] | undefined) {
  const [restoredId] = useState(() => readOpenMission(userId));
  const { openId, openMission } = nav;
  useEffect(() => {
    if (openId && openId === restoredId && missions && !missions.some((m) => m.id === openId)) openMission(null);
  }, [openId, restoredId, missions, openMission]);
}
