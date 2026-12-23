import { size, spacing, stroke, typography } from '@trace/design';
import { usePathname, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';
import { openScreen } from '../../navigation/navigate';
import { routes } from '../../navigation/routes';
import { ownActiveSos } from '../../sos/sosList';
import { useMissionSos } from '../../sos/useMissionSos';
import { useSession } from '../../state/session';
import { useTheme } from '../../theme';
import { Icon } from '../Icon';

/**
 * A bar above the tab bar on every mission screen but the SOS screen while the searcher's own SOS is active (#638),
 * so the state is never lost from sight after the searcher moves to the map or the reports. It opens the SOS screen.
 */
export function ActiveSosBar() {
  const router = useRouter();
  const pathname = usePathname();
  const { color } = useTheme().theme;
  const participantId = useSession((s) => s.participation?.id);
  const list = useMissionSos();
  if (pathname === routes.sos || !ownActiveSos(list.data ?? [], participantId)) return null;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel="SOS פעיל, פתח את מסך ה-SOS"
      onPress={() => openScreen(router, routes.sos)}
      style={[styles.bar, { backgroundColor: color.danger, borderTopColor: color.dangerBorder }]}
    >
      <Icon name="sos" color={color.onDanger} />
      <Text style={[typography.bodyStrong, styles.text, { color: color.onDanger }]}>SOS פעיל</Text>
      <Text style={[typography.meta, { color: color.onDanger }]}>פתח</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.space4,
    minHeight: size.touchTarget,
    paddingHorizontal: spacing.space6,
    borderTopWidth: stroke.strokeStrong,
  },
  text: { flex: 1 },
});
