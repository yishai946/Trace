import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { HistoryScreen } from '../components/HistoryScreen';
import { goBackOr } from '../navigation/navigate';
import { routes } from '../navigation/routes';
import { useRejoin } from '../navigation/useRejoin';
import { useSession } from '../state/session';

/** One mission of the history of "המסעות שלי", read-only (UC-F17). Opened with `?id=` of the mission. */
export default function HistoryRoute() {
  const router = useRouter();
  const rejoin = useRejoin();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const signedIn = useSession((s) => !!s.token);
  const restored = useSession((s) => s.restored);
  // The saved session is read first: opened from a link, the token is not there yet.
  if (!restored) return null;
  if (!signedIn) return <Redirect href={routes.start} />;
  return <HistoryScreen missionId={id ?? ''} onBack={() => goBackOr(router, routes.myMissions)} onRejoin={rejoin} />;
}
