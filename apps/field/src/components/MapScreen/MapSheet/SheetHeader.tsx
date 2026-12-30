import { size, spacing, typography } from '@trace/design';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../../theme';
import { CallsignChip } from '../../CallsignChip';
import type { SheetText } from './sheetState';

interface SheetHeaderProps extends SheetText {
  callsign: number;
}

/** The state of the search in one word, with its colour, and one line under it. */
export function SheetHeader({ tone, title, detail, callsign }: SheetHeaderProps) {
  const { color } = useTheme().theme;
  const dot = { ok: color.success, warn: color.warning, accent: color.accent, neutral: color.inkMuted }[tone];
  return (
    <View style={styles.row}>
      <View style={[styles.dot, { backgroundColor: dot }]} />
      <View accessibilityLiveRegion="polite" style={styles.text}>
        <Text accessibilityRole="header" style={[typography.fieldTitle, { color: color.ink }]}>
          {title}
        </Text>
        <Text style={[typography.fieldMeta, { color: color.inkSecondary }]}>{detail}</Text>
      </View>
      <CallsignChip callsign={callsign} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.space5 },
  dot: { width: size.dot * 2, height: size.dot * 2, borderRadius: size.dot },
  text: { flex: 1 },
});
