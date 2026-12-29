import { radius, spacing } from '@trace/design';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../../theme';
import { NotificationBell } from '../NotificationBell';

/** The notifications bell at the foot of the map, opposite the column of map buttons. */
export function MapButtons() {
  const { color, shadow } = useTheme().theme;
  return (
    <View style={[styles.bell, { backgroundColor: color.surface, boxShadow: shadow.shadowPanel }]}>
      <NotificationBell />
    </View>
  );
}

const styles = StyleSheet.create({
  bell: { position: 'absolute', start: spacing.space5, bottom: spacing.space5, borderRadius: radius.radiusLg },
});
