import { radius, size, spacing, typography } from '@trace/design';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme';
import { Icon } from '../Icon';

export type ReportsView = 'list' | 'map';

const options = [
  { value: 'list', label: 'רשימה', icon: 'list' },
  { value: 'map', label: 'מפה', icon: 'map' },
] as const;

/**
 * Switches a screen between its list and its map (Fm10): two captioned segments of `.tc-seg`. They set a value, so
 * they are radios in a radio group, as in SegmentedChoice.
 */
export function ViewToggle({ value, onChange }: { value: ReportsView; onChange: (value: ReportsView) => void }) {
  const { color } = useTheme().theme;
  return (
    <View
      accessibilityRole="radiogroup"
      aria-label="תצוגה"
      style={[styles.rail, { backgroundColor: color.surfaceSunken }]}
    >
      {options.map((option) => {
        const checked = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            aria-checked={checked}
            accessibilityState={{ checked }}
            accessibilityLabel={option.label}
            onPress={() => onChange(option.value)}
            style={[styles.option, { backgroundColor: checked ? color.surfaceRaised : 'transparent' }]}
          >
            <Icon name={option.icon} color={checked ? color.ink : color.inkSecondary} />
            <Text style={[typography.caption, { color: checked ? color.ink : color.inkSecondary }]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  rail: {
    flexDirection: 'row',
    width: size.viewToggleW,
    padding: spacing.space1,
    borderRadius: radius.radiusLg,
  },
  option: {
    flex: 1,
    // A full touch target; with the rail's padding it is exactly the top bar's height.
    minHeight: size.touchTarget,
    flexDirection: 'row',
    gap: spacing.space2,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.radiusMd,
  },
});
