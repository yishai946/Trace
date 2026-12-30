import { size, spacing, stroke, typography } from '@trace/design';
import { usePathname, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';
import { RLM } from '../../i18n/rtl';
import { openScreen } from '../../navigation/navigate';
import { routes } from '../../navigation/routes';
import { isSosPath, sosFrom } from '../../navigation/sosPath';
import { useSosAvailable } from '../../navigation/useSosAvailable';
import { canRetry } from '../../sos/sendFailure/sendFailureText';
import { useOwnActiveSos } from '../../sos/useOwnActiveSos';
import { useSosOnMap } from '../../sos/useSosOnMap';
import { useUndeliveredFailure } from '../../sos/useUndeliveredFailure';
import { useTheme } from '../../theme';
import { Icon } from '../Icon';

/**
 * A bar above the tab bar on every mission screen but the SOS screen while the searcher's own SOS is active (#638),
 * so the state is never lost from sight in any tab (#1151). It opens the SOS screen, where the SOS is closed. The map
 * says it itself, larger, until the searcher goes back to the search actions. It also says, on every screen, that an
 * SOS was not delivered (#1209).
 */
export function ActiveSosBar({ onOpen }: { onOpen?: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const { color } = useTheme().theme;
  const active = useOwnActiveSos();
  const { sos: onMap } = useSosOnMap();
  const failure = useUndeliveredFailure();
  const available = useSosAvailable();
  const undelivered = failure !== null && !active;
  const said = isSosPath(pathname) || (pathname === routes.map && onMap);
  if (said || (!active && !undelivered)) return null;
  // Once the activity or the mission ended no SOS can be sent, whatever stopped the last one.
  const next = failure && canRetry(failure) && available ? 'נסה שוב או התקשר' : 'התקשר לעזרה';
  const title = undelivered ? 'ה-SOS לא נמסר' : 'SOS פעיל';
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${title}, פתח את מסך ה-SOS`}
      onPress={() => {
        // A dialog that covers the screen closes first, so the SOS screen is not opened behind it.
        onOpen?.();
        openScreen(router, sosFrom(pathname));
      }}
      style={[styles.bar, { backgroundColor: color.danger, borderTopColor: color.dangerBorder }]}
    >
      <Icon name="sos" color={color.onDanger} large />
      <Text style={[typography.fieldTitle, styles.text, { color: color.onDanger }]}>{`${RLM}${title}`}</Text>
      <Text style={[typography.fieldBodyStrong, { color: color.onDanger }]}>{undelivered ? next : 'פרטים וסגירה'}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.space4,
    minHeight: size.controlHXl,
    paddingHorizontal: spacing.space6,
    borderTopWidth: stroke.strokeStrong,
  },
  text: { flex: 1 },
});
