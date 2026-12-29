import { spacing, typography } from '@trace/design';
import { isMissionEnded } from '@trace/domain';
import type { JoinPreview } from '@trace/schemas';
import { StyleSheet, Text, View } from 'react-native';
import { ltr } from '../../i18n/rtl';
import { useTheme } from '../../theme';
import { Badge, type BadgeTone } from '../Badge';
import { Button } from '../Button';
import { Card } from '../Card';

function statusBadge(status: JoinPreview['status']): { label: string; tone: BadgeTone } {
  if (status === 'active') return { label: 'פעיל', tone: 'ok' };
  if (isMissionEnded(status)) return { label: 'הסתיים', tone: 'neutral' };
  return { label: 'מושהה', tone: 'warn' };
}

/** The mission behind the code, with the one action that joins it (UC-F02). */
export function MissionCard({ mission, busy, onJoin }: { mission: JoinPreview; busy: boolean; onJoin: () => void }) {
  const { color } = useTheme().theme;
  const person = mission.missingPerson;
  return (
    <Card tone="strong" accessibilityLabel="אישור הצטרפות">
      <View style={styles.head}>
        <View style={styles.text}>
          <Text style={[typography.fieldTitle, { color: color.ink }]}>{mission.name}</Text>
          {person.name ? (
            <Text style={[typography.fieldMeta, { color: color.inkSecondary }]}>
              {`נעדר: ${person.name}`}
              {person.age === null ? '' : `, ${ltr(person.age)}`}
            </Text>
          ) : null}
        </View>
        <Badge dot {...statusBadge(mission.status)} />
      </View>
      <Button label="הצטרף למסע" variant="primary" size="xl" block disabled={busy} onPress={onJoin} />
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.space4 },
  text: { flex: 1 },
});
