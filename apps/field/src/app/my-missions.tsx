import { useRouter } from 'expo-router';
import { useSession } from '../state/session';
import { Button } from '../components/Button';
import { MissionHistory } from '../components/MissionHistory';
import { Screen } from '../components/Screen';
import { openScreen } from '../navigation/navigate';
import { routes } from '../navigation/routes';

/** Fm15: my missions, the current one and the history of ended ones. */
export default function MyMissionsScreen() {
  const router = useRouter();
  // Once the activity has ended there is no mission to return to: the history below is what is left.
  const ended = useSession((s) => s.participation?.status === 'ended' || !s.missionId);
  return (
    <Screen
      title="המסעות שלי"
      // The profile is kept between missions (UC-F18): it opens here too, also with no mission.
      action={<Button label="הפרופיל שלי" variant="ghost" onPress={() => openScreen(router, routes.profile)} />}
      footer={
        <>
          {ended ? null : (
            <Button label="חזור למסע" variant="primary" size="lg" block onPress={() => router.replace(routes.map)} />
          )}
          <Button label="הצטרף למסע" size="lg" block onPress={() => openScreen(router, routes.join)} />
        </>
      }
    >
      <MissionHistory />
    </Screen>
  );
}
