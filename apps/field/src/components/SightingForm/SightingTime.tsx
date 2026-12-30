import { spacing, typography } from '@trace/design';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ltr } from '../../i18n/rtl';
import { clockOf } from '../../sightings/draft';
import { useTheme } from '../../theme';
import { Button } from '../Button';
import { TextField } from '../TextField';

/**
 * When the missing person was seen: "now" (a null clock, the time of sending) unless the searcher says otherwise, so the
 * usual report needs no typing. "שינוי שעה" opens the field on the present time, which stays as shown from then on;
 * "עכשיו" puts the present time in again.
 */
export function SightingTime({
  clock,
  onType,
  onNow,
  error,
}: {
  clock: string | null;
  /** The searcher typed a time. */
  onType: (clock: string) => void;
  /** The form put the present time there. */
  onNow: (clock: string) => void;
  error?: string;
}) {
  const { color } = useTheme().theme;
  const [editing, setEditing] = useState(false);

  if (!editing && !error) {
    return (
      <View style={styles.row}>
        <View style={styles.fill}>
          <Text style={[typography.fieldMeta, { color: color.inkMuted }]}>מתי</Text>
          <Text style={[typography.fieldBodyStrong, { color: color.ink }]}>
            {clock === null ? 'עכשיו' : ltr(clock)}
          </Text>
        </View>
        <Button
          label="שינוי שעה"
          size="sm"
          onPress={() => {
            onNow(clockOf(new Date()));
            setEditing(true);
          }}
        />
      </View>
    );
  }
  return (
    <View style={styles.editRow}>
      <View style={styles.fill}>
        <TextField
          label="זמן התצפית"
          ltr
          keyboardType="numbers-and-punctuation"
          maxLength={5}
          value={clock ?? ''}
          error={error}
          onChangeText={onType}
        />
      </View>
      <Button label="עכשיו" size="lg" onPress={() => onNow(clockOf(new Date()))} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.space4 },
  // The button sits level with the input, not with its label above.
  editRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.space4 },
});
