import { spacing } from '@trace/design';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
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
  const profile = <Button label="הפרופיל שלי" icon="person" block onPress={() => openScreen(router, routes.profile)} />;
  const join = () => openScreen(router, routes.join);
  return (
    <Screen
      title="המסעות שלי"
      footer={
        ended ? (
          <>
            <Button label="הצטרף למסע" variant="primary" size="xl" block onPress={join} />
            {profile}
          </>
        ) : (
          <>
            <Button label="חזור למסע" variant="primary" size="xl" block onPress={() => router.replace(routes.map)} />
            <View style={styles.row}>
              <View style={styles.cell}>
                <Button label="הצטרף למסע" block onPress={join} />
              </View>
              <View style={styles.cell}>{profile}</View>
            </View>
          </>
        )
      }
    >
      <MissionHistory />
    </Screen>
  );
}

// The profile is kept between missions (UC-F18): it opens from here too, also with no mission.
const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.space4 },
  cell: { flex: 1 },
});
