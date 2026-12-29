import { size } from '@trace/design';
import { Pressable, StyleSheet } from 'react-native';
import { useTheme } from '../../theme';
import { Icon } from '../Icon';

/** The round phone button of the map: it calls the commander at any stage (decision 79). */
export function RoundCallButton({ onPress }: { onPress: () => void }) {
  const { color } = useTheme().theme;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="התקשר למנהל"
      onPress={onPress}
      style={({ pressed }) => [
        styles.circle,
        { borderColor: color.borderStrong, backgroundColor: pressed ? color.surfaceSunken : color.surface },
      ]}
    >
      <Icon name="phone" color={color.ink} large />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  circle: {
    width: size.controlHLg,
    height: size.controlHLg,
    borderRadius: size.controlHLg / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
