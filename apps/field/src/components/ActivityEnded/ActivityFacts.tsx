import { spacing, typography } from '@trace/design';
import { StyleSheet, Text, View } from 'react-native';
import { useActivitySummary } from '../../history/queries';
import { formatSearchDuration } from '../../history/summary';
import { useTheme } from '../../theme';
import { Button } from '../Button';
import { Fact } from './Fact';

/** How long the searcher searched and how many reports and sightings they made, their own only. */
export function ActivityFacts({ missionId }: { missionId: string }) {
  const { color } = useTheme().theme;
  const summary = useActivitySummary(missionId);

  if (summary.data) {
    return (
      <>
        <Fact label="משך החיפוש" value={formatSearchDuration(summary.data.activeSeconds)} />
        <Fact label="דיווחים" value={String(summary.data.reportCount)} />
        <Fact label="תצפיות" value={String(summary.data.sightingCount)} />
      </>
    );
  }
  if (summary.isError) {
    return (
      <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>
        <Text style={[typography.fieldMeta, { color: color.ink }]}>לא ניתן לטעון את סיכום הפעילות</Text>
        <Button label="נסה שוב" onPress={() => void summary.refetch()} />
      </View>
    );
  }
  return (
    <Text role="status" accessibilityLiveRegion="polite" style={[typography.fieldMeta, { color: color.inkMuted }]}>
      טוען את סיכום הפעילות…
    </Text>
  );
}

const styles = StyleSheet.create({
  error: { gap: spacing.space4, alignItems: 'flex-start' },
});
