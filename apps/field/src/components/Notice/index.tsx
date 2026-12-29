import type { ReactNode } from 'react';
import { radius, spacing, typography } from '@trace/design';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme';
import { Icon, type IconName } from '../Icon';

/**
 * A short note on a form (wireframe `.tcx-banner`): neutral for information, `warn` with a warning border for a state
 * the searcher must not miss, such as a report that did not reach the commander. `live` announces it to a screen reader.
 * It is not AlertBanner, which is for SOS only.
 */
export function Notice({
  icon,
  tone = 'neutral',
  children,
  live = false,
  lines,
  actions,
}: {
  icon?: IconName;
  tone?: 'neutral' | 'warn';
  children: string;
  live?: boolean;
  /** Cuts a longer text with "…" after this many lines; only where the full text is shown elsewhere. */
  lines?: number;
  /** Buttons under the text, inside the note's own box. */
  actions?: ReactNode;
}) {
  const { color } = useTheme().theme;
  const warn = tone === 'warn';
  const ink = warn ? color.ink : color.inkSecondary;
  return (
    <View
      accessibilityRole={live ? 'alert' : undefined}
      accessibilityLiveRegion={live ? 'assertive' : undefined}
      style={[styles.box, { backgroundColor: color.surfaceRaised, borderColor: warn ? color.warning : color.border }]}
    >
      {icon ? <Icon name={icon} color={ink} /> : null}
      <Text
        numberOfLines={lines}
        style={[
          typography.fieldMeta,
          styles.text,
          { color: ink },
          warn && { fontWeight: typography.fieldBodyStrong.fontWeight },
        ]}
      >
        {children}
      </Text>
      {actions ? <View style={styles.actions}>{actions}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // The buttons take a line of their own under the icon and the text.
  actions: { width: '100%' },
  box: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    gap: spacing.space5,
    paddingVertical: spacing.space5,
    paddingHorizontal: spacing.space6,
    borderWidth: 1,
    borderRadius: radius.radiusMd,
  },
  text: { flex: 1 },
});
