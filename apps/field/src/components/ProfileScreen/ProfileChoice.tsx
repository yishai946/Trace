import { spacing, typography } from '@trace/design';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme';
import { SegmentedChoice } from '../SegmentedChoice';

const NOT_GIVEN = 'unset';

export interface ProfileChoiceProps<T extends string> {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T | null;
  onChange: (value: T | null) => void;
}

/** One optional rating of the profile: its name over the segments, with "לא צוין" first to clear it. */
export function ProfileChoice<T extends string>({ label, options, value, onChange }: ProfileChoiceProps<T>) {
  const { color } = useTheme().theme;
  return (
    <View style={styles.field}>
      <Text importantForAccessibility="no" aria-hidden style={[typography.fieldMeta, { color: color.inkSecondary }]}>
        {label}
      </Text>
      <SegmentedChoice<T | typeof NOT_GIVEN>
        label={label}
        options={[{ value: NOT_GIVEN, label: 'לא צוין' }, ...options]}
        value={value ?? NOT_GIVEN}
        onChange={(next) => onChange(next === NOT_GIVEN ? null : next)}
      />
    </View>
  );
}

const styles = StyleSheet.create({ field: { gap: spacing.space2 } });
