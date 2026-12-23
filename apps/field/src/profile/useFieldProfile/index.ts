import type { SearcherFieldProfile } from '@trace/schemas';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { enqueue } from '../../outbox';
import { saveProfileCopy } from '../../state/savedProfile';
import { useSession } from '../../state/session';
import { syncOutbox } from '../../tracking';
import { EMPTY_PROFILE, profileKeys, useProfileQuery } from '../profileQuery';
import { PROFILE_STREAM, type QueuedProfileChange } from '../sender';

/** The body the server takes: the profile without its time. */
const toBody = ({ updatedAt: _updatedAt, ...profile }: SearcherFieldProfile) => profile;

/**
 * The searcher's profile for assignment (UC-F18). Each change is kept on the phone at once and goes to the server
 * through the outbox, so it is not lost without a connection and is sent when the connection returns (UC-S03).
 */
export function useFieldProfile() {
  const token = useSession((s) => s.token);
  const queryClient = useQueryClient();
  const query = useProfileQuery();

  const record = useCallback(
    async (profile: SearcherFieldProfile, change: QueuedProfileChange) => {
      queryClient.setQueryData(profileKeys.profile(token), profile);
      await saveProfileCopy(profile);
      await enqueue({ kind: 'profile', missionId: PROFILE_STREAM, payloads: [change] });
      void syncOutbox();
    },
    [queryClient, token],
  );

  const save = useCallback(
    (profile: SearcherFieldProfile) => {
      const next = { ...profile, updatedAt: new Date().toISOString() };
      return record(next, { action: 'save', profile: toBody(next) });
    },
    [record],
  );

  const remove = useCallback(() => record(EMPTY_PROFILE, { action: 'delete' }), [record]);

  return { profile: query.data, failed: query.isError, retry: query.refetch, save, remove };
}
