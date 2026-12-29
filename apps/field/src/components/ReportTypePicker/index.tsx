import { radius, size, spacing, stroke, typography } from '@trace/design';
import { REPORT_TYPE_LABELS, REPORT_TYPES, type ReportType } from '@trace/domain';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme';
import { FieldError } from '../FieldError';
import { Icon, type IconName } from '../Icon';

const ICONS: Record<ReportType, IconName> = {
  finding: 'check',
  hazard: 'hazard',
  inaccessible: 'lock',
  general: 'messages',
  located: 'flag',
};

const LOCATED_NOTE = 'התראה קריטית למנהל, לא סוגר את המסע';

/**
 * The five report categories (Fm08, decision 15) as one radio group: four large tiles in two columns, "הנעדר אותר"
 * full width with what it does. The chosen option is raised with a thicker border.
 */
export function ReportTypePicker({
  value,
  onChange,
  error,
}: {
  value: ReportType | null;
  onChange: (type: ReportType) => void;
  error?: string | null;
}) {
  const { color } = useTheme().theme;
  const option = (type: ReportType) => {
    const selected = value === type;
    const located = type === 'located';
    const note = located ? LOCATED_NOTE : null;
    const rest = located ? color.danger : color.borderField;
    return (
      <Pressable
        key={type}
        role="radio"
        aria-checked={selected}
        accessibilityState={{ checked: selected }}
        accessibilityLabel={note ? `${REPORT_TYPE_LABELS[type]}, ${note}` : REPORT_TYPE_LABELS[type]}
        onPress={() => onChange(type)}
        style={[
          located ? styles.wide : styles.tile,
          {
            backgroundColor: selected ? color.surfaceRaised : color.surfaceSunken,
            borderColor: selected && !located ? color.accent : rest,
            borderWidth: selected ? stroke.strokeStrong : stroke.strokeHairline,
          },
        ]}
      >
        <Icon name={ICONS[type]} size={size.iconXl} color={selected ? color.accent : color.inkSecondary} />
        <Text style={[typography.fieldBodyStrong, { color: color.ink }]}>{REPORT_TYPE_LABELS[type]}</Text>
        {note ? <Text style={[typography.fieldMeta, styles.note, { color: color.inkMuted }]}>{note}</Text> : null}
      </Pressable>
    );
  };

  const [first, second, third, fourth, fifth] = REPORT_TYPES;
  return (
    <View style={styles.field}>
      <View role="radiogroup" aria-label="קטגוריה" style={styles.group}>
        <View style={styles.row}>
          {option(first)}
          {option(second)}
        </View>
        <View style={styles.row}>
          {option(third)}
          {option(fourth)}
        </View>
        {/* "הנעדר אותר" is an alert, not a routine category: a row of its own, in a red frame. */}
        {option(fifth)}
      </View>
      {error ? <FieldError message={error} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.space3 },
  group: { gap: spacing.space4 },
  row: { flexDirection: 'row', gap: spacing.space4 },
  tile: {
    flex: 1,
    minHeight: size.controlHXxl,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.space2,
    borderRadius: radius.radiusXl,
  },
  wide: {
    minHeight: size.controlHXl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.space5,
    paddingHorizontal: spacing.space6,
    paddingVertical: spacing.space2,
    borderRadius: radius.radiusXl,
  },
  // Pushed to the end of the row; it wraps under itself on a narrow phone.
  note: { flex: 1, textAlign: 'right' },
});
