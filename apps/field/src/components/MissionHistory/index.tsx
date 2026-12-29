import { spacing, typography } from '@trace/design';
import { StyleSheet, Text, View } from 'react-native';
import { useEndedMissions } from '../../history/queries';
import { endedDetail } from '../../history/summary';
import { useTheme } from '../../theme';
import { Button } from '../Button';
import { MissionRow } from '../MissionRow';

/** "היסטוריה" (UC-F17): the missions the searcher took part in that ended. Pressing one opens it read-only. */
export function MissionHistory({ onOpen }: { onOpen: (missionId: string) => void }) {
  const { color } = useTheme().theme;
  const missions = useEndedMissions();

  return (
    <View style={styles.stack}>
      <Text accessibilityRole="header" style={[typography.fieldMeta, { color: color.inkMuted }]}>
        היסטוריה
      </Text>
      {missions.isPending ? (
        <Text
          role="status"
          accessibilityLiveRegion="polite"
          style={[typography.fieldBody, { color: color.inkSecondary }]}
        >
          טוען את ההיסטוריה…
        </Text>
      ) : missions.isError ? (
        <View accessibilityRole="alert" style={styles.error}>
          <Text style={[typography.fieldBody, { color: color.ink }]}>לא ניתן לטעון את ההיסטוריה</Text>
          <Button label="נסה שוב" onPress={() => void missions.refetch()} />
        </View>
      ) : missions.data.length === 0 ? (
        <Text style={[typography.fieldBody, { color: color.inkSecondary }]}>עוד אין מסעות שהסתיימו</Text>
      ) : (
        missions.data.map((mission) => (
          <MissionRow
            key={mission.id}
            icon="history"
            title={mission.name}
            detail={endedDetail(mission)}
            onPress={() => onOpen(mission.id)}
          />
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.space4 },
  error: { gap: spacing.space4, alignItems: 'flex-start' },
});
