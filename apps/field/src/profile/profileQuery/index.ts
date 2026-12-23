import type { SearcherFieldProfile } from '@trace/schemas';
import { useQuery } from '@tanstack/react-query';
import { pendingOf } from '../../outbox';
import { loadSavedProfile, saveProfileCopy } from '../../state/savedProfile';
import { useSession } from '../../state/session';
import { getFieldProfile } from '../requests';
import { PROFILE_STREAM } from '../sender';

export const EMPTY_PROFILE: SearcherFieldProfile = {
  fitness: null,
  experience: null,
  skills: [],
  equipment: [],
  organization: null,
  links: [],
  note: null,
  updatedAt: null,
};

export const profileKeys = {
  profile: (token: string | null) => ['field-profile', token] as const,
  invite: (token: string | null) => ['field-profile-invite', token] as const,
};

/**
 * The profile to show: a change not sent yet wins, then the server's, then the copy on the phone when the server
 * cannot be reached. Fails when the server cannot be reached and the phone has no copy.
 */
export async function readProfile(token: string | null, signal: AbortSignal): Promise<SearcherFieldProfile> {
  const saved = await loadSavedProfile();
  const waiting = (await pendingOf('profile', PROFILE_STREAM)).length > 0;
  if (waiting && saved.profile) return saved.profile;
  try {
    const server = await getFieldProfile(token, signal);
    await saveProfileCopy(server);
    return server;
  } catch (error) {
    // Without a copy the phone does not know the profile: an empty form would overwrite it on the next save.
    if (saved.profile) return saved.profile;
    throw error;
  }
}

/** The searcher's profile for assignment (UC-F18), as `readProfile` finds it. Undefined while it loads. */
export function useProfileQuery() {
  const { token, restored } = useSession();
  return useQuery({
    queryKey: profileKeys.profile(token),
    queryFn: ({ signal }) => readProfile(token, signal),
    enabled: restored && !!token,
  });
}
