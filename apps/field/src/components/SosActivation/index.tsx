import { spacing, typography } from '@trace/design';
import { formatCallsign } from '@trace/domain';
import { formatLatLng } from '@trace/geo';
import { SOS_MESSAGE_MAX_LENGTH } from '@trace/schemas';
import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { fixText, ltr } from '../../i18n/rtl';
import type { CurrentFix } from '../../location/useCurrentFix';
import type { SosSendFailure } from '../../sos/sendFailure';
import { canRetry } from '../../sos/sendFailure/sendFailureText';
import { useTheme } from '../../theme';
import { Button } from '../Button';
import { Icon } from '../Icon';
import { Notice } from '../Notice';
import { SosHoldButton } from '../SosHoldButton';
import { SosNotDelivered } from '../SosNotDelivered';
import { SosQuickMessages } from '../SosQuickMessages';
import { TextField } from '../TextField';

export interface SosActivationProps {
  callsign: number | null;
  /** Where the phone is now; null when there is none (the server then uses the last known one). */
  fix: CurrentFix | null;
  sending: boolean;
  /** Why the last send was not delivered, or null; the message stays in the field for the next try. */
  failure: SosSendFailure | null;
  /** The call buttons shown under a failure, before the next try. */
  calls: ReactNode;
  /** How the searcher's previous SOS ended, as a sentence. */
  endedNote: string | null;
  /** The searcher does not need help any more: stop saying that the SOS was not delivered. */
  onDismissFailure: () => void;
  onActivate: (message: string) => void;
  onHeldChange?: (held: boolean) => void;
}

/** From this length the searcher is shown how much room is left. */
const COUNTER_FROM = SOS_MESSAGE_MAX_LENGTH - 100;

/** Fm12 before an SOS: who and where it is sent from, an optional short message (decision 24) and the hold button. */
export function SosActivation({
  callsign,
  fix,
  sending,
  failure,
  calls,
  endedNote,
  onDismissFailure,
  onActivate,
  onHeldChange,
}: SosActivationProps) {
  const { color } = useTheme().theme;
  const [message, setMessage] = useState('');
  const as = callsign === null ? 'יישלח' : `יישלח כקריאה ${ltr(formatCallsign(callsign))}`;
  const from = fix
    ? `${as} עם המיקום ${fixText(formatLatLng(fix.position), fix.accuracy)}`
    : `${as}. המיקום לא זמין; יישלח המיקום האחרון שהגיע לשרת, אם יש.`;
  const hold = (
    <SosHoldButton
      sending={sending}
      retry={failure !== null && canRetry(failure)}
      onActivate={() => onActivate(message)}
      onHeldChange={onHeldChange}
    />
  );
  const field = (
    <View style={styles.field}>
      <TextField
        label="מה קרה? (רשות)"
        value={message}
        onChangeText={setMessage}
        placeholder="כתוב בקצרה"
        maxLength={SOS_MESSAGE_MAX_LENGTH}
        editable={!sending}
      />
      <SosQuickMessages value={message} onChange={setMessage} maxLength={SOS_MESSAGE_MAX_LENGTH} disabled={sending} />
      {/* Only near the limit: on a small phone the line would push the calls off the screen. */}
      {message.length >= COUNTER_FROM ? (
        <Text style={[typography.fieldMeta, { color: color.inkMuted }]}>
          {ltr(`${message.length}/${SOS_MESSAGE_MAX_LENGTH}`)}
        </Text>
      ) : null}
    </View>
  );
  return (
    <View style={styles.stack}>
      {failure ? <SosNotDelivered failure={failure} messageKept={message !== ''} /> : null}
      {failure ? calls : null}
      {endedNote ? <Notice icon="check">{endedNote}</Notice> : null}
      <View style={styles.location}>
        <Icon name="locate" color={color.inkSecondary} />
        <Text style={[typography.fieldMeta, styles.locationText, { color: color.inkSecondary }]}>{from}</Text>
      </View>
      {/* The hold button keeps its place in the tree: moving it under a finger loses the press on Android (#644). */}
      {failure ? null : field}
      {hold}
      {failure ? field : null}
      {failure ? (
        <Button label="לא צריך עזרה" variant="ghost" block disabled={sending} onPress={onDismissFailure} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.space5 },
  field: { gap: spacing.space4 },
  location: { flexDirection: 'row', alignItems: 'center', gap: spacing.space4 },
  locationText: { flex: 1 },
});
