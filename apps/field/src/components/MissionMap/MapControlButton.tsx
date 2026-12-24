import { radius, size } from '@trace/design';
import { Pressable, StyleSheet } from 'react-native';
import { useTheme } from '../../theme';
import { Icon, type IconName } from '../Icon';

/** One icon button of the column over the map (`.tc-btn--icon`), a touch target wide, so it hides little of the map. */
export function MapControlButton({ label, icon, onPress }: { label: string; icon: IconName; onPress: () => void }) {
  const { color } = useTheme().theme;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.button, { backgroundColor: pressed ? color.surfaceRaised : color.surface }]}
    >
      <Icon name={icon} color={color.inkSecondary} large />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: size.touchTarget,
    height: size.touchTarget,
    borderRadius: radius.radiusMd,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
