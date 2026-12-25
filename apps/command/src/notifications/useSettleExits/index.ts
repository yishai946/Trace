import type { TimelineEvent } from '@trace/schemas';
import { useEffect } from 'react';
import { endedExitIds } from '../endedExitIds';

/**
 * Marks an out-of-polygon notification as handled once the Timeline shows the exit is over (UC-S04). It reads the
 * Timeline, so it also catches what happened while the live connection was down or before a reload.
 */
export function useSettleExits(events: TimelineEvent[] | undefined, settleAll: (ids: string[]) => void) {
  useEffect(() => {
    const ids = endedExitIds(events ?? []);
    if (ids.length > 0) settleAll(ids);
  }, [events, settleAll]);
}
