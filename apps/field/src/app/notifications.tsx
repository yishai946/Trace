import { Redirect } from 'expo-router';
import { NotificationsScreen } from '../components/NotificationsScreen';
import { routes } from '../navigation/routes';
import { useSession } from '../state/session';

/** The notifications of the mission, opened from the bell over the mission screens. Without a mission there are none: the map says why. */
export default function NotificationsRoute() {
  const inMission = useSession((s) => !!s.token && !!s.missionId);
  return inMission ? <NotificationsScreen /> : <Redirect href={routes.map} />;
}
