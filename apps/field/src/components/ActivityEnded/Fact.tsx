import { spacing, typography } from '@trace/design';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme';

/** One line of the ended screen's card: what it is and its value, read out together. */
export function Fact({ label, value }: { label: string; value: string }) {
  const { color } = useTheme().theme;
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={styles.fact}>
      <Text style={[typography.fieldMeta, { color: color.inkMuted }]}>{label}</Text>
      <Text style={[typography.fieldBodyStrong, styles.value, { color: color.ink }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fact: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.space6 },
  value: { flexShrink: 1 },
});
