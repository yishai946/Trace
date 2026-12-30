import { isolate, ltr } from '../../i18n/rtl';
import { spacing, typography } from '@trace/design';
import type { Mission } from '@trace/schemas';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { formatDateTime } from '../../mission/missionArea';
import { endedOutcome } from '../../history/summary';
import { useOwnActivity } from '../../history/queries';
import { useTheme } from '../../theme';
import { ActivityFacts } from '../ActivityEnded/ActivityFacts';
import { Card } from '../Card';
import { Button } from '../Button';
import { ActivityItems } from './ActivityItems';
import { DetailLine } from '../DetailLine';

/**
 * One mission of the history, read-only (Fm15, UC-F17, decision 95): how it ended or that the searcher left it, the
 * missing person's details and what the searcher did in it. Their own reports and sightings only.
 */
export function HistoryDetails({ mission }: { mission: Mission }) {
  const { color } = useTheme().theme;
  const activity = useOwnActivity(mission.id);
  const outcome = endedOutcome(mission);
  const person = mission.missingPerson;
  const notes = [person.description, person.additionalInfo, mission.stopped?.note, mission.located?.note].filter(
    (note) => !!note,
  );
  const mine = activity.data;
  const who = [person.name, person.age === null ? null : ltr(person.age)].filter((part) => part !== null).join(', ');

  return (
    <View role="region" accessibilityLabel="צפייה במסע, קריאה בלבד" style={styles.panel}>
      <Card>
        <View>
          <DetailLine first label="תוצאה" value={outcome.result} />
          {who ? <DetailLine label="הנעדר" value={who} /> : null}
          {outcome.endedAt ? <DetailLine label="הסתיים" value={ltr(formatDateTime(outcome.endedAt))} /> : null}
          {mine ? <DetailLine label="סימן קריאה" value={String(mine.callsign)} /> : null}
          {mine ? <DetailLine label="הצטרפתי" value={ltr(formatDateTime(mine.joinedAt))} /> : null}
          {mine?.polygon ? <DetailLine label="הפוליגון שלי" value={`פוליגון ${isolate(mine.polygon.name)}`} /> : null}
        </View>
      </Card>
      <Card>
        <ActivityFacts missionId={mission.id} />
      </Card>
      {mission.status === 'paused' ? (
        <Text style={[typography.fieldBody, { color: color.inkSecondary }]}>אפשר להצטרף שוב כשהמסע יחזור לפעול.</Text>
      ) : null}
      {notes.map((note) => (
        <Text key={note} style={[typography.fieldBody, { color: color.inkSecondary }]}>
          {note}
        </Text>
      ))}
      <Text accessibilityRole="header" style={[typography.fieldMeta, { color: color.inkMuted }]}>
        הדיווחים והתצפיות שלי
      </Text>
      {activity.isPending ? (
        <ActivityIndicator color={color.inkMuted} accessibilityLabel="טוען את הפעילות" />
      ) : activity.isError ? (
        <View accessibilityRole="alert" style={styles.error}>
          <Text style={[typography.fieldBody, { color: color.ink }]}>לא ניתן לטעון את הפעילות שלך</Text>
          <Button label="נסה שוב" onPress={() => void activity.refetch()} />
        </View>
      ) : (
        <ActivityItems activity={activity.data} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: spacing.space5 },
  error: { gap: spacing.space4, alignItems: 'flex-start' },
});
