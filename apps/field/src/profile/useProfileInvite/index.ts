import { isSearcherProfileEmpty } from '@trace/domain';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { dismissProfileInvite, loadSavedProfile } from '../../state/savedProfile';
import { useSession } from '../../state/session';
import { profileKeys, useProfileQuery } from '../profileQuery';

/**
 * The invitation on the home screen after joining (UC-F18 step 2): shown while the profile is empty, until the searcher
 * closes it. Once closed it does not come back, also after a restart.
 */
export function useProfileInvite() {
  const { token } = useSession();
  const queryClient = useQueryClient();
  const { data: profile } = useProfileQuery();
  const dismissed = useQuery({
    queryKey: profileKeys.invite(token),
    queryFn: async () => (await loadSavedProfile()).inviteDismissed,
    enabled: !!token,
  });
  const dismiss = useCallback(async () => {
    queryClient.setQueryData(profileKeys.invite(token), true);
    await dismissProfileInvite();
  }, [queryClient, token]);
  const visible = dismissed.data === false && !!profile && isSearcherProfileEmpty(profile);
  return { visible, dismiss };
}
