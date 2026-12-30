import { spacing } from '@trace/design';
import { StyleSheet, View } from 'react-native';
import { useSession } from '../../state/session';
import { Button } from '../Button';
import { MissionHistory } from '../MissionHistory';
import { Screen } from '../Screen';
import { SignOut } from '../SignOut';
import { CurrentMission } from './CurrentMission';

export interface MyMissionsProps {
  onBack: () => void;
  onOpenMission: () => void;
  onOpenHistory: (missionId: string) => void;
  onJoin: () => void;
  onOpenProfile: () => void;
}

/** "המסעות שלי": the current mission, the history, joining another, the profile and sign-out. */
export function MyMissions({ onBack, onOpenMission, onOpenHistory, onJoin, onOpenProfile }: MyMissionsProps) {
  // Once the activity has ended there is no mission to return to: the history is what is left.
  const ended = useSession((s) => s.participation?.status === 'ended' || !s.missionId);
  return (
    <Screen
      title="המסעות שלי"
      leading={<Button label="חזרה" icon="back" variant="ghost" onPress={onBack} />}
      footer={
        <>
          <Button
            label={ended ? 'הצטרף למסע' : 'הצטרף למסע אחר'}
            icon="qr"
            variant={ended ? 'primary' : 'secondary'}
            size="xl"
            block
            onPress={onJoin}
          />
          {/* The profile is kept between missions (UC-F18): it opens from here too, also with no mission. */}
          <View style={styles.row}>
            <View style={styles.half}>
              <Button label="הפרופיל שלי" icon="person" block onPress={onOpenProfile} />
            </View>
            <View style={styles.half}>
              <SignOut as="button" />
            </View>
          </View>
        </>
      }
    >
      {ended ? null : <CurrentMission onPress={onOpenMission} />}
      <MissionHistory onOpen={onOpenHistory} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.space4 },
  half: { flex: 1 },
});
