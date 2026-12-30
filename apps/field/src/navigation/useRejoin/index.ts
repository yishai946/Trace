import { useRouter } from 'expo-router';
import { useSession } from '../../state/session';
import { openScreen } from '../navigate';
import { routes } from '../routes';

/** Opens the join screen with the mission's code already filled in, to confirm (decision 70). */
export function useRejoin(): (joinCode: string | undefined) => void {
  const router = useRouter();
  return (joinCode) => {
    if (joinCode) useSession.getState().setPendingJoinCode(joinCode);
    openScreen(router, routes.join);
  };
}
