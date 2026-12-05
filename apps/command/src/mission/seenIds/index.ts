import { useQueryClient } from '@tanstack/react-query';
import { MARK_SEEN_MAX_IDS, type SeenIds, type SeenKind } from '@trace/schemas';
import { useCallback, useMemo } from 'react';
import { missionKeys, useMarkSeen, useSeenQuery, useSosAcksQuery } from '../missionQueries';

const none: ReadonlySet<string> = new Set();

/**
 * What the commander dealt with, kept on the server per commander so it follows them to another browser (#444): the
 * reports and sightings they saw (`seen`, of one mission), the SOS they acknowledged (`sos_ack`, of all their missions).
 * `ready` is false until the server answered; a failed read counts as nothing dealt with, so an SOS is never hidden.
 * Adds show at once and are sent in the background.
 */
export function useSeenIds(kind: SeenKind, missionId: string | undefined) {
  const queryClient = useQueryClient();
  const seen = useSeenQuery(missionId, kind === 'seen');
  const acks = useSosAcksQuery(kind === 'sos_ack');
  const query = kind === 'seen' ? seen : acks;
  const { mutate } = useMarkSeen();
  const key = kind === 'seen' ? missionKeys.seen(missionId ?? '') : missionKeys.sosAcks;

  const add = useCallback(
    (added: string[]) => {
      if (!missionId) return;
      const cached = queryClient.getQueryData<SeenIds>(key);
      const fresh = added.filter((id) => !cached?.ids.includes(id));
      if (fresh.length === 0) return;
      // A read still on its way would bring back the list without these ids: it is dropped, and asked again once stored.
      void queryClient.cancelQueries({ queryKey: key });
      if (cached) queryClient.setQueryData<SeenIds>(key, { ids: [...cached.ids, ...fresh] });
      for (let from = 0; from < fresh.length; from += MARK_SEEN_MAX_IDS) {
        mutate(
          { missionId, kind, ids: fresh.slice(from, from + MARK_SEEN_MAX_IDS) },
          { onSuccess: () => queryClient.invalidateQueries({ queryKey: key }) },
        );
      }
    },
    [queryClient, key, mutate, missionId, kind],
  );

  const data = query.data;
  const ids = useMemo(() => (data ? new Set(data.ids) : none), [data]);
  return { ids, ready: !query.isPending, add };
}
