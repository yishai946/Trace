import type { Theme } from '@trace/design';

export type ButtonVariant = 'secondary' | 'primary' | 'danger' | 'dangerOutline' | 'ghost';

/**
 * The fill, text and border of a button. A disabled one is drawn as an empty field, not faded: faded text on a faded
 * fill cannot be read in direct sunlight. `quiet` buttons have no fill, so pressing them raises the surface instead.
 */
export function buttonColors(color: Theme['color'], variant: ButtonVariant, disabled: boolean) {
  if (disabled) {
    return { fill: color.surfaceSunken, ink: color.inkSecondary, border: color.borderStrong, quiet: true };
  }
  const colors = {
    secondary: { fill: 'transparent', ink: color.ink, border: color.borderStrong, quiet: true },
    ghost: { fill: 'transparent', ink: color.inkSecondary, border: 'transparent', quiet: true },
    primary: { fill: color.primary, ink: color.onPrimary, border: 'transparent', quiet: false },
    danger: { fill: color.danger, ink: color.onDanger, border: 'transparent', quiet: false },
    dangerOutline: { fill: 'transparent', ink: color.dangerInkSoft, border: color.dangerBorder, quiet: true },
  };
  return colors[variant];
}
