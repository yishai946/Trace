import { radius, spacing, typography } from '@trace/design';
import { useQueryClient } from '@tanstack/react-query';
import { usePathname } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { isolate, ltr } from '../../i18n/rtl';
import { confirmCritical, useCriticalAckRetry } from '../../messages/criticalAck';
import { useReadReceipt } from '../../messages/useReadReceipt';
import { sosFrom } from '../../navigation/sosPath';
import { routes } from '../../navigation/routes';
import { useCriticalMessage } from '../../messages/useCriticalMessage';
import { formatTime } from '../../mission/missionArea';
import { useUndeliveredSos } from '../../sos/useUndeliveredSos';
import { useTheme } from '../../theme';
import { ActiveSosBar } from '../ActiveSosBar';
import { Button } from '../Button';
import { CallCommanderButton } from '../CallCommanderButton';
import { FullScreenDialog } from '../FullScreenDialog';
import { PhoneColumn } from '../PhoneColumn';
import { SosButton } from '../SosButton';

/**
 * A critical message from the commander over the whole app (UC-F12, decision 27). It has no close: only "קראתי ומאשר"
 * takes it away, and the Android back button does nothing. The SOS circle and the call to the commander stay at hand.
 */
export function CriticalMessage() {
  const { color } = useTheme().theme;
  const queryClient = useQueryClient();
  // The message can cover a report form, where SOS opens on top of it.
  const overForm = sosFrom(usePathname()) === routes.sosOverForm;
  const undelivered = useUndeliveredSos((s) => s.failure !== null);
  const { message, waitingIds, placement } = useCriticalMessage();
  const more = waitingIds.length - 1;
  useReadReceipt(queryClient, placement === 'screen' ? message : null);
  // Here, since it is mounted over every mission screen whether or not a message is shown.
  useCriticalAckRetry(queryClient);
  if (!message || placement !== 'screen') return null;

  return (
    <FullScreenDialog onRequestClose={() => undefined} accessibilityViewIsModal>
      <PhoneColumn>
        <SafeAreaView style={[styles.fill, { backgroundColor: color.dangerSurface }]}>
          <View style={styles.head}>
            <Text
              style={[typography.fieldBodyStrong, styles.badge, { color: color.dangerInk, borderColor: color.danger }]}
            >
              הודעה קריטית מהמנהל
            </Text>
            <SosButton large overForm={overForm} />
          </View>
          <ScrollView contentContainerStyle={styles.body}>
            <Text
              accessibilityRole="header"
              accessibilityLiveRegion="assertive"
              style={[typography.fieldDisplay, { color: color.ink }]}
            >
              {message.body}
            </Text>
            <Text style={[typography.fieldBody, { color: color.inkSecondary }]}>
              {`${isolate(message.sender.name)}, ${ltr(formatTime(message.sentAt))}`}
            </Text>
            {more > 0 ? (
              <Text style={[typography.fieldBodyStrong, { color: color.ink }]}>
                {more === 1 ? 'ועוד הודעה קריטית אחת אחריה' : `ועוד ${more} הודעות קריטיות אחריה`}
              </Text>
            ) : null}
          </ScrollView>
          <View style={styles.actions}>
            <Button
              label="קראתי ומאשר"
              variant="primary"
              size="xl"
              block
              icon="check"
              onPress={() => void confirmCritical(queryClient, message.id)}
            />
            <CallCommanderButton />
          </View>
          {/* The message covers the screen, so it says itself that an SOS was not delivered (#1222). */}
          {undelivered ? <ActiveSosBar /> : null}
        </SafeAreaView>
      </PhoneColumn>
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.space6,
    padding: spacing.space7,
  },
  badge: {
    flexShrink: 1,
    borderWidth: 1,
    borderRadius: radius.radiusSm,
    paddingHorizontal: spacing.space5,
    paddingVertical: spacing.space2,
  },
  body: { flexGrow: 1, gap: spacing.space6, paddingHorizontal: spacing.space7 },
  actions: { gap: spacing.space5, padding: spacing.space7 },
});
