import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { HistoryScreen } from '../components/HistoryScreen';
import { goBackOr } from '../navigation/navigate';
import { routes } from '../navigation/routes';
import { useSession } from '../state/session';

/** One ended mission of "המסעות שלי", read-only (UC-F17). Opened with `?id=` of the mission. */
export default function HistoryRoute() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const signedIn = useSession((s) => !!s.token);
  if (!signedIn) return <Redirect href={routes.start} />;
  return <HistoryScreen missionId={id ?? ''} onBack={() => goBackOr(router, routes.myMissions)} />;
}
