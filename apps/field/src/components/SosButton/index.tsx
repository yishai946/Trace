import { size, stroke, typography } from '@trace/design';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';
import { openScreen } from '../../navigation/navigate';
import { routes } from '../../navigation/routes';
import { useSosAvailable } from '../../navigation/useSosAvailable';
import { useTheme } from '../../theme';

export interface SosButtonProps {
  large?: boolean;
  /** On a report form: SOS opens on top of it, so "back" returns to what was typed (#1239). */
  overForm?: boolean;
  onOpen?: () => void;
}

/**
 * The red circle with the word SOS that opens the SOS screen (#570), in place of a tab. Opening the screen sends nothing:
 * the SOS goes only after the 3 second hold there, so a stray touch costs nothing and a real one is never slowed.
 * Gone once no SOS can be sent. Over the map it is larger; in the bar of the other
 * mission screens it is a little smaller.
 */
export function SosButton({ large = false, overForm = false, onOpen }: SosButtonProps) {
  const router = useRouter();
  const { color } = useTheme().theme;
  const available = useSosAvailable();
  if (!available) return null;
  const diameter = large ? size.sosBadge : size.controlHLg;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="SOS, פתח את מסך החירום"
      onPress={() => {
        // A dialog that covers the screen closes first, so the SOS screen is not opened behind it.
        onOpen?.();
        openScreen(router, overForm ? routes.sosOverForm : routes.sos);
      }}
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
      {/* The word must fit the circle, so it does not grow with the phone's text size; a screen reader reads the label. */}
      <Text allowFontScaling={false} style={[typography.fieldBodyStrong, { color: color.onDanger }]}>
        SOS
      </Text>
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
