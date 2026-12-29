import { radius, size, spacing, stroke, typography } from '@trace/design';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme';
import { addQuickMessage, QUICK_MESSAGES } from './quickMessages';

export interface SosQuickMessagesProps {
  /** The SOS message as it is now. */
  value: string;
  onChange: (message: string) => void;
  maxLength: number;
  disabled: boolean;
}

/** Fm12: ready-made SOS messages (#1150). A press only fills the message; the SOS still goes by the hold alone. */
export function SosQuickMessages({ value, onChange, maxLength, disabled }: SosQuickMessagesProps) {
  const { color } = useTheme().theme;
  return (
    <View style={styles.group}>
      <Text style={[typography.fieldMeta, { color: color.inkSecondary }]}>מה קרה? (רשות)</Text>
      <View style={styles.row}>
        {QUICK_MESSAGES.map((quick) => {
          const chosen = value === quick;
          return (
            <Pressable
              key={quick}
              accessibilityRole="button"
              accessibilityState={{ selected: chosen, disabled }}
              aria-pressed={chosen}
              aria-disabled={disabled}
              disabled={disabled}
              onPress={() => onChange(addQuickMessage(value, quick, maxLength))}
              style={({ pressed }) => [
                styles.chip,
                {
                  backgroundColor: chosen || pressed ? color.surfaceRaised : 'transparent',
                  borderColor: chosen ? color.accent : color.borderStrong,
                  borderWidth: chosen ? stroke.strokeStrong : stroke.strokeHairline,
                },
              ]}
            >
              <Text
                style={[
                  chosen ? typography.fieldBodyStrong : typography.fieldBody,
                  { color: disabled ? color.inkMuted : color.ink },
                ]}
              >
                {quick}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.space2 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.space4 },
  chip: {
    flexGrow: 1,
    minHeight: size.touchTarget,
    paddingHorizontal: spacing.space5,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.radiusMd,
  },
});
