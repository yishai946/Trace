import { useIsFocused, useRouter } from 'expo-router';
import { JoinForm } from '../components/JoinForm';
import { openMission, openScreen } from '../navigation/navigate';
import { routes } from '../navigation/routes';
import { useBackTo } from '../navigation/useBackTo';

/** Fm02: join a mission by QR, link or join code (UC-F02). */
export default function JoinScreen() {
  const router = useRouter();
  const focused = useIsFocused();
  // Opened first (a join link), "back" would leave the app: it goes to the searcher's missions instead.
  useBackTo(() => router.replace(routes.myMissions), focused && !router.canGoBack());
  return (
    <JoinForm
      scanning={focused}
      onJoined={() => openMission(router)}
      onOpenMyMissions={() => openScreen(router, routes.myMissions)}
      onOpenProfile={() => openScreen(router, routes.profile)}
    />
  );
}
