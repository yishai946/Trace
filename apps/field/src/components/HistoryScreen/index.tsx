import { spacing, typography } from '@trace/design';
import { isMissionEnded } from '@trace/domain';
import type { Mission } from '@trace/schemas';
import { StyleSheet, Text, View } from 'react-native';
import { useHistoryMissions } from '../../history/queries';
import { useSession } from '../../state/session';
import { useTheme } from '../../theme';
import { Button } from '../Button';
import { Screen } from '../Screen';
import { HistoryDetails } from './HistoryDetails';

/** Why there is no "הצטרף שוב" on a mission the searcher left that has not ended; null when there is one. */
function rejoinNote(mission: Mission, free: boolean): string | null {
  if (isMissionEnded(mission.status)) return null;
  if (mission.status === 'paused') return 'אפשר להצטרף שוב כשהמסע יחזור לפעול.';
  return free ? null : 'אפשר להצטרף שוב אחרי סיום הפעילות במסע הנוכחי.';
}

export interface HistoryScreenProps {
  missionId: string;
  onBack: () => void;
  /** Joins again a mission the searcher left while it is still active (decision 70). */
  onRejoin: (joinCode: string) => void;
}

/**
 * A mission of the history on a screen of its own, read-only (UC-F17, decision 95). The only action besides going back
 * is joining again, while the mission is active.
 */
export function HistoryScreen({ missionId, onBack, onRejoin }: HistoryScreenProps) {
  const { color } = useTheme().theme;
  const missions = useHistoryMissions();
  const mission = missions.data?.find((m) => m.id === missionId);
  // Not while they take part in a mission: joining would leave that one without finishing it.
  const free = useSession((s) => !s.missionId || s.participation?.status === 'ended');
  const rejoin = mission?.status === 'active' && free ? mission : null;
  const note = mission ? rejoinNote(mission, free) : null;
  const leading = <Button label="חזרה" icon="back" variant="ghost" onPress={onBack} />;
  const message = [typography.fieldBody, { color: color.inkSecondary }];

  return (
    <Screen
      title={mission?.name ?? 'היסטוריה'}
      subtitle="קריאה בלבד"
      leading={leading}
      footer={
        rejoin ? (
          <Button label="הצטרף שוב" variant="primary" size="xl" block onPress={() => onRejoin(rejoin.joinCode)} />
        ) : undefined
      }
    >
      {mission ? (
        <HistoryDetails mission={mission} rejoinNote={note} />
      ) : missions.isError ? (
        <View accessibilityRole="alert" style={styles.error}>
          <Text style={message}>לא ניתן לטעון את ההיסטוריה</Text>
          <Button label="נסה שוב" onPress={() => void missions.refetch()} />
        </View>
      ) : missions.isPending ? (
        <Text role="status" accessibilityLiveRegion="polite" style={message}>
          טוען את ההיסטוריה…
        </Text>
      ) : (
        <Text style={message}>המסע לא נמצא בהיסטוריה</Text>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ error: { gap: spacing.space4, alignItems: 'flex-start' } });
