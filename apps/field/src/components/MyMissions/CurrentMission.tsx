import { spacing, typography } from '@trace/design';
import { StyleSheet, Text, View } from 'react-native';
import { useMission, useMissionPolygons } from '../../mission/queries';
import { statusBadge } from '../../mission/statusBadge';
import { taskTitle } from '../../mission/taskTitle';
import { useSession } from '../../state/session';
import { useTheme } from '../../theme';

import { MenuRow } from '../MenuRow';

/** "עכשיו": the mission the searcher is in, what they are doing in it, and the way back to it. */
export function CurrentMission({ onPress }: { onPress: () => void }) {
  const { color } = useTheme().theme;
  const participation = useSession((s) => s.participation);
  const mission = useMission().data;
  const polygon = useMissionPolygons().data?.find((p) => p.id === participation?.polygonId);
  const detail = participation?.polygonId ? taskTitle(participation.taskStatus, polygon?.name) : 'ממתין לשיבוץ';

  return (
    <View style={styles.stack}>
      <Text accessibilityRole="header" style={[typography.fieldMeta, { color: color.inkMuted }]}>
        עכשיו
      </Text>
      <MenuRow
        current
        icon="map"
        title={mission?.name ?? 'המסע הנוכחי'}
        detail={detail}
        badge={mission ? statusBadge(mission.status) : undefined}
        onPress={onPress}
      />
    </View>
  );
}

const styles = StyleSheet.create({ stack: { gap: spacing.space4 } });
