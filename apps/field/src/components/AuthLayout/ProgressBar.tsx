import { spacing } from '@trace/design';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../../theme';
import { pendingTokens } from '../../theme/pending';

export interface AuthStep {
  number: 1 | 2;
  name: string;
}

const STEPS = [1, 2] as const;

/** The two segments of the sign-in. Without a step both are full and nothing is read: the sign-in is behind. */
export function ProgressBar({ step }: { step?: AuthStep }) {
  const { color } = useTheme().theme;
  return (
    <View
      accessible={!!step}
      accessibilityLabel={step ? `שלב ${step.number} מתוך ${STEPS.length}, ${step.name}` : undefined}
      style={styles.row}
    >
      {STEPS.map((n) => (
        <View
          key={n}
          testID="auth-segment"
          style={[styles.segment, { backgroundColor: !step || n <= step.number ? color.accent : color.surfaceRaised }]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.space3 },
  segment: {
    width: pendingTokens.authProgressW,
    height: pendingTokens.authProgressH,
    borderRadius: pendingTokens.authProgressH / 2,
  },
});
