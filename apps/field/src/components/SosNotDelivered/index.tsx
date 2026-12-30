import { typography } from '@trace/design';
import { useEffect } from 'react';
import { Platform, Text, Vibration } from 'react-native';
import { ltr } from '../../i18n/rtl';
import { EMERGENCY_NUMBER } from '../../phone';
import type { SosSendFailure } from '../../sos/sendFailure';
import { canRetry, SEND_REASON } from '../../sos/sendFailure/sendFailureText';
import { useTheme } from '../../theme';
import { Card } from '../Card';

// Android reads vibrate/pause durations; iOS always vibrates a fixed 400 ms and reads the array as the pauses between.
const NOT_DELIVERED_PATTERN = Platform.select({ ios: [0, 200], default: [0, 400, 200, 400] });

/**
 * UC-F13's Offline flow on Fm12: the SOS did not reach anyone, so the searcher is told so at once and can call
 * emergency services through the regular dialer (decision 24). It sits at the top of the SOS screen so it is never cut off or pushed below the fold; the calls come right under it, and the hold button stays for the next try.
 */
export function SosNotDelivered({ failure, messageKept }: { failure: SosSendFailure; messageKept: boolean }) {
  const { color } = useTheme().theme;
  // The searcher may not be looking at the screen: a short double pulse says the SOS did not go out.
  useEffect(() => {
    Vibration.vibrate(NOT_DELIVERED_PATTERN);
  }, [failure]);
  return (
    <Card tone="danger" accessibilityRole="alert" accessibilityLiveRegion="assertive">
      <Text style={[typography.fieldHeading, { color: color.ink }]}>ה-SOS לא נמסר</Text>
      <Text style={[typography.fieldBody, { color: color.ink }]}>{SEND_REASON[failure]}</Text>
      <Text style={[typography.fieldBodyStrong, { color: color.ink }]}>
        {`התקשר עכשיו לשירותי החירום (${ltr(EMERGENCY_NUMBER)}).`}
      </Text>
      {canRetry(failure) ? (
        <Text style={[typography.fieldMeta, { color: color.dangerInkSoft }]}>
          {`${messageKept ? 'ההודעה נשמרה; ' : ''}לחיצה ארוכה נוספת תנסה לשלוח שוב.`}
        </Text>
      ) : null}
    </Card>
  );
}
