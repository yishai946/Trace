import { radius, spacing, stroke } from '@trace/design';
import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';
import { useTheme } from '../../theme';

export interface CardProps extends Omit<ViewProps, 'style'> {
  /** `strong` for what the screen is about; `warn` and `danger` for a state the searcher must not miss. */
  tone?: 'plain' | 'strong' | 'warn' | 'danger';
  children: ReactNode;
}

/** A block of related facts on a Field screen. The tone only repeats what the words inside say. */
export function Card({ tone = 'plain', children, ...props }: CardProps) {
  const { color } = useTheme().theme;
  const border = { plain: color.border, strong: color.accent, warn: color.warning, danger: color.danger }[tone];
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: tone === 'danger' ? color.dangerSurface : color.surfaceSunken,
          borderColor: border,
          borderWidth: tone === 'plain' ? stroke.strokeHairline : stroke.strokeStrong,
        },
      ]}
      {...props}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.space4, padding: spacing.space6, borderRadius: radius.radiusLg },
});
