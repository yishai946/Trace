import { size, spacing, stroke, typography } from '@trace/design';
import { usePathname, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ltr, RLM } from '../../i18n/rtl';
import { openScreen } from '../../navigation/navigate';
import { routes, tabs } from '../../navigation/routes';
import { EMERGENCY_NUMBER } from '../../phone';
import { canRetry } from '../../sos/sendFailure/sendFailureText';
import { useUndeliveredSos, useUndeliveredStore } from '../../sos/undeliveredSos';
import { useSession } from '../../state/session';
import { useTheme } from '../../theme';
import { Icon } from '../Icon';

const TAB_PATHS: string[] = tabs.map((tab) => tab.href);

/**
 * Says on every screen but the SOS screen that the SOS was not delivered (#1209), until it is delivered or the searcher
 * closes it. It opens the SOS screen, where to try again and to call. The mission screens have it above the tab bar; the
 * one with `root` is for the screens outside them.
 */
export function UndeliveredSosBar({ root = false }: { root?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { color } = useTheme().theme;
  const failure = useUndeliveredSos();
  const dismiss = useUndeliveredStore((s) => s.dismiss);
  // After the activity ended, or when the server does not allow it, trying again cannot help: only the call is offered.
  const ended = useSession((s) => s.participation?.status === 'ended');
  if (!failure || pathname === routes.sos || (root && TAB_PATHS.includes(pathname))) return null;
  const title = `${RLM}ה-SOS לא נמסר`;
  const call = `התקשר ${ltr(EMERGENCY_NUMBER)}`;
  const next = canRetry(failure) && !ended ? `נסה שוב או ${call}` : call;
  return (
    <View
      accessibilityLiveRegion="assertive"
      style={[
        styles.bar,
        { backgroundColor: color.danger, borderTopColor: color.dangerBorder, paddingBottom: root ? insets.bottom : 0 },
      ]}
    >
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`${title}. ${next}`}
        onPress={() => openScreen(router, routes.sos)}
        style={styles.open}
      >
        <Icon name="sos" color={color.onDanger} large />
        <View style={styles.text}>
          <Text style={[typography.fieldTitle, { color: color.onDanger }]}>{title}</Text>
          <Text style={[typography.fieldBodyStrong, { color: color.onDanger }]}>{next}</Text>
        </View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="סגור את ההודעה" onPress={dismiss} style={styles.close}>
        <Text style={[typography.fieldBodyStrong, { color: color.onDanger }]}>סגור</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: stroke.strokeStrong },
  open: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.space4,
    minHeight: size.controlHXl,
    paddingHorizontal: spacing.space6,
    paddingVertical: spacing.space2,
  },
  text: { flex: 1 },
  close: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: size.touchTarget,
    minHeight: size.touchTarget,
    paddingHorizontal: spacing.space6,
  },
});
