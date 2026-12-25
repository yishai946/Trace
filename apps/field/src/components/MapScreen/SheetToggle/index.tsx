import { size, spacing, typography } from '@trace/design';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../../theme';

interface SheetToggleProps {
  collapsed: boolean;
  onToggle: () => void;
  /** Beside the map there is nothing to shrink. */
  hidden?: boolean;
}

/** The handle at the top of the map sheet: shrinks it to its two main actions, so the map is not hidden (Fm06). */
export function SheetToggle({ collapsed, onToggle, hidden = false }: SheetToggleProps) {
  const { color } = useTheme().theme;
  if (hidden) return null;
  const label = collapsed ? 'הרחב את החלונית' : 'הקטן את החלונית';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-expanded={!collapsed}
      onPress={onToggle}
      style={styles.handle}
    >
      <View style={[styles.grip, { backgroundColor: color.inkFaint }]} />
      <Text style={[typography.caption, { color: color.inkMuted }]}>{collapsed ? 'הרחב' : 'הקטן'}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  handle: { minHeight: size.touchTarget, alignItems: 'center', justifyContent: 'center', gap: spacing.space1 },
  grip: { width: size.touchTarget, height: spacing.space2, borderRadius: spacing.space1 },
});
