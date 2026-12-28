import { useEffect, useSyncExternalStore } from 'react';
import { dismissedNotices, dismissNotice, keepDismissed, subscribeDismissed } from './dismissedNotices';
import type { ProbabilityInfo } from './info';

/** The notices still on the map, and how to close one of them. */
export function useDismissedNotices({ missionId, notices }: ProbabilityInfo) {
  const id = missionId ?? '';
  const closed = useSyncExternalStore(subscribeDismissed, () => dismissedNotices(id));
  useEffect(() => {
    // Without a mission the map is not loaded yet, and its notices say nothing about what holds.
    if (missionId)
      keepDismissed(
        missionId,
        notices.map((notice) => notice.text),
      );
  }, [missionId, notices]);
  return {
    shown: notices.filter((notice) => !closed.has(notice.text)),
    close: (text: string) => dismissNotice(id, text),
  };
}
