import { SOS_MESSAGE_MAX_LENGTH } from '@trace/schemas';
import { formatCallsign } from '@trace/domain';
import { formatLatLng } from '@trace/geo';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { typography, spacing } from '@trace/design';
import { fixText, isolate, ltr } from '../../i18n/rtl';
import type { CurrentFix } from '../../location/useCurrentFix';
import type { SosSendFailure } from '../../sos/sendFailure';
import { useTheme } from '../../theme';
import { Notice } from '../Notice';
import { SosHoldButton } from '../SosHoldButton';
import { SosFacts } from '../SosFacts';
import { SosNotDelivered } from '../SosNotDelivered';
import { TextField } from '../TextField';

export interface SosActivationProps {
  callsign: number | null;
  polygonName: string | null;
  /** The phone's fix taken when the screen opened; null when there is none (the server then uses the last known one). */
  fix: CurrentFix | null;
  sending: boolean;
  /** Why the last send was not delivered, or null; the message stays in the field for the next try. */
  failure: SosSendFailure | null;
  /** How the searcher's previous SOS ended, as a sentence. */
  endedNote: string | null;
  onActivate: (message: string) => void;
  onHeldChange?: (held: boolean) => void;
}

/** Fm12 before an SOS: the hold button, who and where it is sent from, and an optional short message (decision 24). */
export function SosActivation({
  callsign,
  polygonName,
  fix,
  sending,
  failure,
  endedNote,
  onActivate,
  onHeldChange,
}: SosActivationProps) {
  const { color } = useTheme().theme;
  const [message, setMessage] = useState('');
  const sentTo = polygonName
    ? `נשלח למנהל ולמחפשים בפוליגון ${isolate(polygonName)}, עם זהות ומיקום.`
    : 'נשלח למנהל, עם זהות ומיקום.';
  return (
    <View style={styles.stack}>
      {failure ? <SosNotDelivered failure={failure} /> : null}
      {endedNote ? <Notice icon="check">{endedNote}</Notice> : null}
      <SosHoldButton sending={sending} onActivate={() => onActivate(message)} onHeldChange={onHeldChange} />
      <Text
        style={[typography.meta, styles.center, { color: color.inkSecondary }]}
      >{`לחיצה ארוכה להפעלה. ${sentTo}`}</Text>
      <SosFacts
        rows={[
          { label: 'נשלח כ-', value: callsign === null ? 'לא ידוע' : formatCallsign(callsign) },
          {
            label: 'מיקום',
            value: fix
              ? fixText(formatLatLng(fix.position), fix.accuracy)
              : 'לא זמין. יישלח המיקום האחרון שהגיע לשרת, אם יש',
          },
        ]}
      />
      <TextField
        label="הודעה קצרה (אופציונלי)"
        value={message}
        onChangeText={setMessage}
        placeholder="לדוגמה: נפלתי, כאב ברגל"
        maxLength={SOS_MESSAGE_MAX_LENGTH}
        editable={!sending}
      />
      <Text style={[typography.meta, { color: color.inkMuted }]}>
        {ltr(`${message.length}/${SOS_MESSAGE_MAX_LENGTH}`)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.space6 },
  center: { textAlign: 'center' },
});
