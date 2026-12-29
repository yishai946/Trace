import { spacing, typography } from '@trace/design';
import { StyleSheet, Text, View } from 'react-native';
import { useEndedMissions } from '../../history/queries';
import { useTheme } from '../../theme';
import { Button } from '../Button';
import { Screen } from '../Screen';
import { HistoryDetails } from './HistoryDetails';

/** An ended mission on a screen of its own, read-only (UC-F17, decision 95): no action but going back. */
export function HistoryScreen({ missionId, onBack }: { missionId: string; onBack: () => void }) {
  const { color } = useTheme().theme;
  const missions = useEndedMissions();
  const mission = missions.data?.find((m) => m.id === missionId);
  const leading = <Button label="חזרה" icon="back" variant="ghost" size="sm" onPress={onBack} />;
  const message = [typography.fieldBody, { color: color.inkSecondary }];

  return (
    <Screen title={mission?.name ?? 'מסע שהסתיים'} subtitle="קריאה בלבד" leading={leading}>
      {mission ? (
        <HistoryDetails mission={mission} />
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
