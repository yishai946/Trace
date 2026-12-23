import { radius, spacing, stroke, typography } from '@trace/design';
import { useEffect } from 'react';
import { Platform, StyleSheet, Text, Vibration, View } from 'react-native';
import { ltr } from '../../i18n/rtl';
import { EMERGENCY_NUMBER } from '../../phone';
import type { SosSendFailure } from '../../sos/sendFailure';
import { canRetry, SEND_REASON } from '../../sos/sendFailure/sendFailureText';
import { useTheme } from '../../theme';

// Android reads vibrate/pause durations; iOS always vibrates a fixed 400 ms and reads the array as the pauses between.
const NOT_DELIVERED_PATTERN = Platform.select({ ios: [0, 200], default: [0, 400, 200, 400] });

/**
 * UC-F13's Offline flow on Fm12: the SOS did not reach anyone, so the searcher is told so at once and can call
 * emergency services through the regular dialer (decision 24). It sits at the top of the SOS screen so it is never cut off or pushed below the fold; the hold button stays for the next try.
 */
export function SosNotDelivered({ failure }: { failure: SosSendFailure }) {
  const { color } = useTheme().theme;
  // The searcher may not be looking at the screen: a short double pulse says the SOS did not go out.
  useEffect(() => {
    Vibration.vibrate(NOT_DELIVERED_PATTERN);
  }, [failure]);
  return (
    <View style={styles.stack}>
      <View
        accessibilityRole="alert"
        accessibilityLiveRegion="assertive"
        style={[styles.card, { backgroundColor: color.dangerSurface, borderColor: color.dangerBorder }]}
      >
        <Text style={[typography.bodyStrong, { color: color.ink }]}>ה-SOS לא נמסר</Text>
        <Text style={[typography.body, { color: color.ink }]}>{SEND_REASON[failure]}</Text>
        <Text style={[typography.meta, { color: color.dangerInkSoft }]}>
          {`יש להתקשר לשירותי החירום (${ltr(EMERGENCY_NUMBER)}).${canRetry(failure) ? ' ההודעה נשמרה; לחיצה ארוכה נוספת תנסה לשלוח שוב.' : ''}`}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.space5 },
  card: {
    gap: spacing.space4,
    padding: spacing.space6,
    borderWidth: stroke.strokeStrong,
    borderRadius: radius.radiusLg,
  },
});
