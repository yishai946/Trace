import { size, spacing, stroke, typography } from '@trace/design';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme';
import { Icon, type IconName } from '../Icon';

/**
 * What became of something the searcher sent: a large symbol, a headline that says it in one line, and under it the
 * details. The symbol and its color only repeat the words.
 */
export function SubmitOutcome({
  tone,
  icon,
  heading,
  children,
}: {
  tone: 'ok' | 'warn';
  icon: IconName;
  heading: string;
  children?: ReactNode;
}) {
  const { color } = useTheme().theme;
  const ink = tone === 'ok' ? color.success : color.warning;
  return (
    <View style={styles.outcome}>
      <View style={[styles.circle, { borderColor: ink }]}>
        <Icon name={icon} color={ink} size={size.iconXl} />
      </View>
      <Text
        role="status"
        accessibilityLiveRegion="polite"
        style={[typography.fieldHeading, styles.text, { color: color.ink }]}
      >
        {heading}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  outcome: { gap: spacing.space7 },
  circle: {
    width: size.controlHTile,
    height: size.controlHTile,
    borderRadius: size.controlHTile / 2,
    borderWidth: stroke.strokeStrong,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  text: { textAlign: 'center' },
});
