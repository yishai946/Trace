import { spacing } from '@trace/design';
import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAlerts } from '../../alerts';
import { useWithdrawPauseAlert } from '../../mission/useWithdrawPauseAlert';
import { openScreen } from '../../navigation/navigate';
import { useTheme } from '../../theme';
import { Button } from '../Button';
import { Notice } from '../Notice';

/**
 * The alerts the app raised while it is open, above the mission screens, which give them room so nothing is covered:
 * an SOS sent to the searcher, a message from the commander, a new LKP, and a change of the missing person's details
 * or of the searcher's polygon. Each announces itself, opens its screen when it has one, and can be closed.
 */
export function AlertBanners() {
  const router = useRouter();
  const { color } = useTheme().theme;
  const alerts = useAlerts((s) => s.alerts);
  const dismiss = useAlerts((s) => s.dismiss);
  useWithdrawPauseAlert();
  if (alerts.length === 0) return null;
  // An SOS goes first: what is further down may need a scroll.
  const ordered = [...alerts].sort((a, b) => Number(b.kind === 'sos') - Number(a.kind === 'sos'));
  return (
    <SafeAreaView edges={['top']} style={[styles.area, { backgroundColor: color.surface }]}>
      <ScrollView persistentScrollbar contentContainerStyle={styles.list}>
        {ordered.map(({ id, kind, title, text, href }) => (
          <Notice
            key={id}
            tone="warn"
            live
            icon={kind === 'sos' ? 'sos' : kind === 'message' ? 'messages' : 'alert'}
            lines={kind === 'message' ? 2 : undefined}
            actions={
              <View style={styles.actions}>
                {href ? (
                  <Button
                    label="פתח"
                    size="md"
                    onPress={() => {
                      dismiss(id);
                      openScreen(router, href);
                    }}
                  />
                ) : null}
                <Button label="סגור" variant="ghost" onPress={() => dismiss(id)} />
              </View>
            }
          >
            {`${title}: ${text}`}
          </Notice>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Several alerts scroll inside their share of the screen, so the screen below stays usable.
  area: { maxHeight: '21%' },
  list: { padding: spacing.space6, gap: spacing.space4 },
  actions: { flexDirection: 'row', gap: spacing.space4 },
});
