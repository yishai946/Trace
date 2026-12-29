import { spacing, typography } from '@trace/design';
import type { JoinPreview } from '@trace/schemas';
import { StyleSheet, Text, View } from 'react-native';
import { ltr } from '../../i18n/rtl';
import { statusBadge } from '../../mission/statusBadge';
import { useTheme } from '../../theme';
import { Badge } from '../Badge';
import { Button } from '../Button';
import { Card } from '../Card';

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
