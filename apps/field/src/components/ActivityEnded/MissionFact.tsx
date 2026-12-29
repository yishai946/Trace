import { spacing, typography } from '@trace/design';
import type { Mission } from '@trace/schemas';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme';
import { Card } from '../Card';

/** Which mission it was: its name and the missing person. */
export function MissionFact({ mission }: { mission: Mission }) {
  const { color } = useTheme().theme;
  const person = mission.missingPerson.name;
  return (
    <Card>
      <View style={styles.fact}>
        <Text style={[typography.fieldMeta, { color: color.inkMuted }]}>מסע</Text>
        <Text style={[typography.fieldBodyStrong, styles.value, { color: color.ink }]}>
          {person ? `${mission.name}, ${person}` : mission.name}
        </Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  fact: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.space6 },
  value: { flexShrink: 1 },
});
