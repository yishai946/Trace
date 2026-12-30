import { spacing, typography } from '@trace/design';
import { formatCallsign } from '@trace/domain';
import { formatLatLng } from '@trace/geo';
import type { Sos } from '@trace/schemas';
import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { fixText, isolate, ltr } from '../../i18n/rtl';
import { formatDateTime, formatTime } from '../../mission/missionArea';
import { canRetry, CLOSE_REASON } from '../../sos/sendFailure/sendFailureText';
import type { SosSendFailure } from '../../sos/sendFailure';
import { useTheme } from '../../theme';
import { Button } from '../Button';
import { Card } from '../Card';
import { Notice } from '../Notice';

export interface SosActiveProps {
  sos: Sos;
  closing: boolean;
  /** Why the last attempt to close it failed, or null. */
  closeFailure: SosSendFailure | null;
  /** Closes the SOS; `onFailed` runs when the attempt fails. */
  onClose: (onFailed: () => void) => void;
  /** The call buttons, which stay through every state of the SOS. */
  calls: ReactNode;
}

/** When the location was taken; with its date when that was not the day of the SOS, so an old one cannot pass for today's. */
function takenAt(recordedAt: string, activatedAt: string): string {
  const sameDay = new Date(recordedAt).toDateString() === new Date(activatedAt).toDateString();
  return sameDay ? formatTime(recordedAt) : formatDateTime(recordedAt);
}

/** The SOS screen's body while the searcher's SOS is active (Fm12 SOS פעיל): who it went to, what was sent, and closing. */
export function SosActive({ sos, closing, closeFailure, onClose, calls }: SosActiveProps) {
  const { color } = useTheme().theme;
  const [confirming, setConfirming] = useState(false);
  const sentTo = sos.polygon ? `נשלח למנהל ולמחפשים בפוליגון ${isolate(sos.polygon.name)}` : 'נשלח למנהל';
  const where = sos.location
    ? `מיקום ${fixText(formatLatLng(sos.location.position.coordinates), sos.location.accuracy)} · נקלט ב-${ltr(takenAt(sos.location.recordedAt, sos.activatedAt))}`
    : 'מיקום לא ידוע';
  const text = [typography.fieldBody, { color: color.ink }];
  return (
    <View style={styles.stack}>
      {confirming ? null : (
        <>
          <Card tone="danger" accessibilityLabel="SOS פעיל">
            <Text style={[typography.fieldTitle, { color: color.ink }]}>{sentTo}</Text>
            <Text style={text}>{`נשלח כ-${ltr(formatCallsign(sos.sender.callsign))} ${isolate(sos.sender.name)}`}</Text>
            <Text style={text}>{where}</Text>
            {sos.message ? <Text style={text}>{`הודעה: ${isolate(sos.message)}`}</Text> : null}
          </Card>
          <Text style={[typography.fieldBody, { color: color.inkSecondary }]}>
            ה-SOS נשאר פעיל עד שאתה או המנהל סוגרים אותו. כשהמנהל סוגר את האירוע, עדכון הסגירה יופיע כאן.
          </Text>
          {closeFailure ? (
            <Notice icon="alert" tone="warn" live>
              {CLOSE_REASON[closeFailure]}
            </Notice>
          ) : null}
        </>
      )}
      {confirming ? (
        <>
          {closing ? null : (
            <Notice icon="alert" tone="warn">
              לסגור את ה-SOS? המנהל והמחפשים שקיבלו אותו יקבלו עדכון סגירה.
            </Notice>
          )}
          {closing ? (
            <Notice icon="alert" tone="warn" live>
              סוגר את ה-SOS ומעדכן את המקבלים…
            </Notice>
          ) : null}
          <Button
            label={closing ? 'סוגר…' : 'כן, סגור את ה-SOS'}
            variant="danger"
            size="lg"
            block
            disabled={closing}
            onPress={() => onClose(() => setConfirming(false))}
          />
          <Button label="השאר פעיל" size="lg" block disabled={closing} onPress={() => setConfirming(false)} />
        </>
      ) : null}
      {calls}
      {confirming ? null : closeFailure && !canRetry(closeFailure) ? null : (
        <Button label="סגור SOS…" size="lg" block onPress={() => setConfirming(true)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({ stack: { gap: spacing.space6 } });
