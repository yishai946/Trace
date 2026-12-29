import { radius, size, spacing, stroke, typography } from '@trace/design';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme';

export interface ChoiceListProps<T extends string> {
  /** Shown above the choices and read as the group's name. */
  label: string;
  options: readonly { value: T; label: string }[];
  selected: readonly T[];
  onChange: (selected: T[]) => void;
}

/**
 * Any number of choices as chips that wrap, so a long list stays on one screen. Each chip is a checkbox and each change
 * applies at once. One choice out of a few is a SegmentedChoice.
 */
export function ChoiceList<T extends string>({ label, options, selected, onChange }: ChoiceListProps<T>) {
  const { color } = useTheme().theme;
  const toggle = (value: T) =>
    onChange(selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value]);

  return (
    <View style={styles.field}>
      <Text importantForAccessibility="no" aria-hidden style={[typography.fieldMeta, { color: color.inkSecondary }]}>
        {label}
      </Text>
      <View role="group" aria-label={label} style={styles.chips}>
        {options.map((option) => {
          const checked = selected.includes(option.value);
          return (
            <Pressable
              key={option.value}
              accessibilityRole="checkbox"
              accessibilityLabel={option.label}
              accessibilityState={{ checked }}
              aria-checked={checked}
              onPress={() => toggle(option.value)}
              style={({ pressed }) => [
                styles.chip,
                checked
                  ? {
                      backgroundColor: color.surfaceRaised,
                      borderColor: color.accent,
                      borderWidth: stroke.strokeStrong,
                    }
                  : {
                      backgroundColor: pressed ? color.surfaceHover : color.surfaceSunken,
                      borderColor: color.borderField,
                    },
              ]}
            >
              <Text style={[checked ? typography.fieldBodyStrong : typography.fieldBody, { color: color.ink }]}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.space2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.space4 },
  chip: {
    minHeight: size.controlHLg,
    paddingHorizontal: spacing.space7,
    justifyContent: 'center',
    borderWidth: stroke.strokeHairline,
    borderRadius: radius.radiusMd,
  },
});
