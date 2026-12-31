import { useRouter } from 'expo-router';
import { MyMissions } from '../components/MyMissions';
import { goBackOr, openMission, openScreen } from '../navigation/navigate';
import { routes } from '../navigation/routes';
import { useSession } from '../state/session';

/** Fm15: my missions, the current one and the history of ended ones. */
export default function MyMissionsScreen() {
  const router = useRouter();
  const ended = useSession((s) => s.participation?.status === 'ended' || !s.missionId);
  return (
    <MyMissions
      onBack={() => goBackOr(router, ended ? routes.join : routes.map)}
      onOpenMission={() => openMission(router)}
      onOpenHistory={(id) => openScreen(router, { pathname: routes.history, params: { id } })}
      onJoin={() => openScreen(router, routes.join)}
      onOpenProfile={() => openScreen(router, routes.profile)}
    />
  );
}
