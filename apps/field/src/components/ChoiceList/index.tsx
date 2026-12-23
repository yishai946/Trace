import { radius, size, spacing, stroke, typography } from '@trace/design';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme';
import { Icon } from '../Icon';

export interface ChoiceListProps<T extends string> {
  /** Shown above the choices and read as the group's name. */
  label: string;
  options: readonly { value: T; label: string }[];
  selected: readonly T[];
  onChange: (selected: T[]) => void;
  /** One choice at most, as radios, with "לא צוין" first to clear it. Otherwise any number, as checkboxes. */
  single?: boolean;
}

const NOT_GIVEN = 'לא צוין';

/**
 * Trace Console Checkbox for React Native (`.tc-check`, `.tc-radio`): a row per choice, the whole row is the touch
 * target. Each change applies at once.
 */
export function ChoiceList<T extends string>({
  label,
  options,
  selected,
  onChange,
  single = false,
}: ChoiceListProps<T>) {
  const { color } = useTheme().theme;
  const rows: { value: T | null; label: string }[] = single
    ? [{ value: null, label: NOT_GIVEN }, ...options]
    : [...options];

  const toggle = (value: T | null) => {
    if (single) onChange(value === null ? [] : [value]);
    else if (value !== null)
      onChange(selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value]);
  };

  return (
    <View style={styles.field}>
      <Text importantForAccessibility="no" aria-hidden style={[typography.meta, { color: color.inkSecondary }]}>
        {label}
      </Text>
      <View
        accessibilityRole={single ? 'radiogroup' : undefined}
        role={single ? undefined : 'group'}
        aria-label={label}
      >
        {rows.map((row) => {
          const checked = row.value === null ? selected.length === 0 : selected.includes(row.value);
          return (
            <Pressable
              key={row.value ?? NOT_GIVEN}
              accessibilityRole={single ? 'radio' : 'checkbox'}
              accessibilityLabel={row.label}
              accessibilityState={{ checked }}
              aria-checked={checked}
              onPress={() => toggle(row.value)}
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: color.surfaceHover }]}
            >
              <View
                style={[
                  styles.box,
                  single && styles.round,
                  checked
                    ? { backgroundColor: color.accent, borderColor: color.accent }
                    : { borderColor: color.inkMuted },
                ]}
              >
                {checked ? <Icon name="check" size={size.checkIcon} color={color.onPrimary} /> : null}
              </View>
              <Text style={[typography.body, { color: color.ink }]}>{row.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.space2 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.space5,
    minHeight: size.touchTarget,
    paddingHorizontal: spacing.space2,
    borderRadius: radius.radiusMd,
  },
  box: {
    width: size.checkbox,
    height: size.checkbox,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: stroke.strokeField,
    borderRadius: radius.radiusSm,
  },
  round: { borderRadius: size.checkbox / 2 },
});
