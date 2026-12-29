import { Redirect, useRouter } from 'expo-router';
import { ProfileScreen } from '../components/ProfileScreen';
import { goBackOr } from '../navigation/navigate';
import { routes } from '../navigation/routes';
import { useSession } from '../state/session';

/** "הפרופיל שלי" (UC-F18), opened from עוד and from the invitation after joining. Signed-in searchers only. */
export default function ProfileRoute() {
  const signedIn = useSession((s) => !!s.token);
  const router = useRouter();
  return signedIn ? <ProfileScreen onBack={() => goBackOr(router, routes.map)} /> : <Redirect href={routes.start} />;
}
