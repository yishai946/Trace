import { size, stroke } from '@trace/design';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';
import { openScreen } from '../../navigation/navigate';
import { routes } from '../../navigation/routes';
import { useSosAvailable } from '../../navigation/useSosAvailable';
import { useTheme } from '../../theme';
import { Icon } from '../Icon';

/**
 * The red circle over the map that opens the SOS screen (#570), in place of a tab. Opening the screen sends nothing:
 * the SOS goes only after the 3 second hold there, so a stray touch costs nothing and a real one is never slowed.
 * Gone once no SOS can be sent. Over the map it is larger; in the bar of the other
 * mission screens it is the height of a touch target, beside the bell.
 */
export function SosButton({ large = false }: { large?: boolean }) {
  const router = useRouter();
  const { color } = useTheme().theme;
  const available = useSosAvailable();
  if (!available) return null;
  const diameter = large ? size.controlHLg : size.touchTarget;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="SOS, פתח את מסך החירום"
      onPress={() => openScreen(router, routes.sos)}
      style={[
        styles.circle,
        {
          width: diameter,
          height: diameter,
          borderRadius: diameter / 2,
          backgroundColor: color.danger,
          borderColor: color.dangerBorder,
        },
      ]}
    >
      <Icon name="sos" color={color.onDanger} large={large} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  circle: {
    borderWidth: stroke.strokeStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
