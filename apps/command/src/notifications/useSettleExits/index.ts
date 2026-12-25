import type { Participant, TimelineEvent } from '@trace/schemas';
import { useEffect } from 'react';
import { outsideSearchers } from '../../mission/outsideSearchers';

interface Loaded<T> {
  data: T[] | undefined;
  isFetching: boolean;
}

/**
 * Marks an out-of-polygon notification as handled once it no longer holds: the searcher came back, or is no longer
 * Searching there (UC-S04). It reads the same state as the warning on the map, so it also catches what happened while
 * the live connection was down or before a reload. It waits for both lists, so an old one cannot settle a new exit.
 */
export function useSettleExits(
  { timeline, participants }: { timeline: Loaded<TimelineEvent>; participants: Loaded<Participant> },
  settleAll: (ids: string[]) => void,
) {
  const fetching = timeline.isFetching || participants.isFetching;
  useEffect(() => {
    if (fetching || !timeline.data || !participants.data) return;
    const outside = outsideSearchers(timeline.data, participants.data);
    const settled = timeline.data
      .filter(
        (event) =>
          event.type === 'searcher.left_polygon' &&
          !outside.some((s) => s.participantId === event.subject.id && s.since === event.occurredAt),
      )
      .map((event) => `warning:${event.id}`);
    if (settled.length > 0) settleAll(settled);
  }, [fetching, timeline.data, participants.data, settleAll]);
}
