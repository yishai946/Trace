import { typography } from '@trace/design';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme';

/** The screen's name in the top bar, with an optional second line. A long title wraps instead of being cut. */
export function ScreenTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  const { color } = useTheme().theme;
  return (
    <View style={styles.title}>
      <Text accessibilityRole="header" numberOfLines={2} style={[typography.fieldTitle, { color: color.ink }]}>
        {title}
      </Text>
      {subtitle ? <Text style={[typography.fieldMeta, { color: color.inkMuted }]}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({ title: { flex: 1 } });
