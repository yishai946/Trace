import { size, spacing, typography } from '@trace/design';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme';
import { CallsignChip } from '../CallsignChip';

/** That the searcher waits, and their call sign, named so the number is not a riddle. */
export function WaitingState({ callsign }: { callsign: number }) {
  const { color } = useTheme().theme;
  return (
    <View accessibilityLabel="סטטוס שיבוץ" style={styles.row}>
      <View style={[styles.dot, { backgroundColor: color.accent }]} />
      <View style={styles.text}>
        <Text accessibilityRole="header" style={[typography.fieldTitle, { color: color.ink }]}>
          ממתין לשיבוץ
        </Text>
        <Text style={[typography.meta, { color: color.inkMuted }]}>המנהל ישבץ אותך לפוליגון. נודיע לך.</Text>
      </View>
      <View style={styles.callsign}>
        <Text style={[typography.meta, { color: color.inkMuted }]}>קריאה</Text>
        <CallsignChip callsign={callsign} waiting />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.space4 },
  dot: { width: size.dot * 2, height: size.dot * 2, borderRadius: size.dot },
  text: { flex: 1 },
  callsign: { flexDirection: 'row', alignItems: 'center', gap: spacing.space2 },
});
