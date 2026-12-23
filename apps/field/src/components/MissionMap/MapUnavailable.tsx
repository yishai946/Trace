import { spacing, typography } from '@trace/design';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme';

/** Stands in for the map where it cannot be drawn: no map key, or a build without the native map (Expo Go). */
export function MapUnavailable({
  accessibilityLabel,
  configured,
}: {
  accessibilityLabel: string;
  /** The native map is in this build, so what is missing is the map key. */
  configured: boolean;
}) {
  const { theme } = useTheme();
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={[styles.notice, { backgroundColor: theme.color.mapGround }]}
    >
      <Text style={[typography.body, { color: theme.color.inkSecondary }]}>
        {configured ? 'המפה לא מוגדרת: חסר EXPO_PUBLIC_MAPTILER_API_KEY' : 'המפה דורשת בילד פיתוח (לא Expo Go)'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.space7 },
});
