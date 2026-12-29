import { opacity, radius, size, spacing, typography } from '@trace/design';
import { Pressable, StyleSheet, Text, View, type PressableProps } from 'react-native';
import { useTheme } from '../../theme';
import { Badge } from '../Badge';
import { Icon, type IconName } from '../Icon';
import { buttonColors, type ButtonVariant } from './buttonColors';

export interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  /** The action as a verb ("שלח דיווח"), also the screen reader name unless `accessibilityLabel` is given. */
  label: string;
  /**
   * One `primary` per area; `danger` only for SOS; `dangerOutline` for leaving or deleting; `ghost` for a quiet
   * secondary action (`.tc-btn--ghost`).
   */
  variant?: ButtonVariant;
  /** `lg` for a second action or a call, `xl` for the one main action of a screen or sheet; `sm` inside a row. */
  size?: 'sm' | 'md' | 'lg' | 'xl';
  /** A tile with a large icon above the label, such as the two report actions of a search. */
  stacked?: boolean;
  /** Full width of its section (`.tc-btn--block`). */
  block?: boolean;
  icon?: IconName;
  /** A quiet word at the end of the button, such as "אופציונלי" (wireframe `.tcx-meta`). */
  trailing?: string;
  /** An accent count after the label, such as the reports of the polygon on the map (Fm06). */
  badge?: string;
}

/** Trace Console Button for React Native, in the sizes a searcher can hit while walking. At least 44px high. */
export function Button({
  label,
  variant = 'secondary',
  size: buttonSize = 'md',
  stacked = false,
  block = false,
  icon,
  trailing,
  badge,
  disabled,
  accessibilityLabel,
  ...props
}: ButtonProps) {
  const { color } = useTheme().theme;
  const off = !!disabled;
  const { fill, ink, border, quiet } = buttonColors(color, variant, off);
  const text = buttonSize === 'xl' ? typography.fieldTitle : typography.fieldBodyStrong;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: off }}
      aria-disabled={off}
      disabled={disabled}
      style={({ pressed }) => [
        styles.base,
        styles[buttonSize],
        stacked && styles.stacked,
        block && styles.block,
        {
          backgroundColor: pressed && quiet ? color.surfaceRaised : fill,
          borderColor: border,
          opacity: pressed && !quiet ? opacity.opacityPressed : 1,
        },
      ]}
      {...props}
    >
      {icon ? <Icon name={icon} color={ink} size={stacked ? size.iconXl : size.iconLg} /> : null}
      <Text style={[buttonSize === 'sm' ? typography.fieldMeta : text, styles.label, { color: ink }]}>{label}</Text>
      {/* A box of its own: a badge aligns itself to the top of a row. */}
      {badge ? (
        <View>
          <Badge tone="accent" label={badge} />
        </View>
      ) : null}
      {trailing ? (
        <Text style={[typography.fieldMeta, styles.trailing, { color: color.inkMuted }]}>{trailing}</Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    paddingHorizontal: spacing.space7,
    paddingVertical: spacing.space2,
    borderWidth: 1,
    borderRadius: radius.radiusMd,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.space4,
  },
  sm: { minHeight: size.touchTarget, paddingHorizontal: spacing.space6 },
  md: { minHeight: size.controlHLg },
  lg: { minHeight: size.controlHXl },
  xl: { minHeight: size.controlHXxl },
  stacked: { flexDirection: 'column', minHeight: size.controlHTile, gap: spacing.space2 },
  block: { alignSelf: 'stretch' },
  label: { textAlign: 'center', flexShrink: 1 },
  // Pushes the word to the end of the button, away from the label.
  trailing: { marginStart: 'auto' },
});
