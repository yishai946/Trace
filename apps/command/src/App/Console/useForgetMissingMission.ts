import { useEffect, useState } from 'react';
import type { Mission } from '@trace/schemas';
import { navigate } from '../../navigation/location';
import type { ConsoleNav } from './useConsoleNav';

/** A mission in the address the console was opened at that is not in the commander's list (no access): back to the list. */
export function useForgetMissingMission(nav: ConsoleNav, missions: Mission[] | undefined) {
  const [restoredId] = useState(() => nav.openId);
  const { openId } = nav;
  useEffect(() => {
    if (openId && openId === restoredId && missions && !missions.some((m) => m.id === openId)) {
      navigate('/', { replace: true });
    }
  }, [openId, restoredId, missions]);
}
