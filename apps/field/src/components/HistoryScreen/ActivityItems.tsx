import { REPORT_TYPE_LABELS } from '@trace/domain';
import { spacing, typography } from '@trace/design';
import type { OwnActivity } from '@trace/schemas';
import { StyleSheet, Text, View } from 'react-native';
import { ltr } from '../../i18n/rtl';
import { formatDateTime } from '../../mission/missionArea';
import { useTheme } from '../../theme';
import { Card } from '../Card';

/** The reports and sightings the searcher sent in the mission, as plain read-only rows (UC-F17). */
export function ActivityItems({ activity }: { activity: Pick<OwnActivity, 'reports' | 'sightings'> }) {
  const { color } = useTheme().theme;
  const rows = [
    ...activity.reports.map((report) => ({
      key: report.id,
      title: REPORT_TYPE_LABELS[report.type],
      time: report.reportedAt,
      text: report.text,
    })),
    ...activity.sightings.map((sighting) => ({
      key: sighting.id,
      title: `תצפית ${sighting.number}`,
      time: sighting.observedAt,
      text: sighting.description ?? '',
    })),
  ];
  if (rows.length === 0) {
    return (
      <Text style={[typography.fieldBody, { color: color.inkSecondary }]}>לא נשלחו דיווחים או תצפיות במסע הזה</Text>
    );
  }
  return (
    <View accessibilityLabel="הדיווחים והתצפיות שלי" style={styles.list}>
      {rows.map((row) => (
        <Card key={row.key}>
          <View>
            <Text style={[typography.fieldBodyStrong, { color: color.ink }]}>{row.title}</Text>
            {row.text ? <Text style={[typography.fieldBody, { color: color.ink }]}>{row.text}</Text> : null}
            <Text style={[typography.fieldMeta, { color: color.inkSecondary }]}>{ltr(formatDateTime(row.time))}</Text>
          </View>
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ list: { gap: spacing.space4 } });
