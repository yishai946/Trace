import { isolate, ltr } from '../../i18n/rtl';
import { radius, spacing, stroke, typography } from '@trace/design';
import type { OwnMessage } from '@trace/schemas';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { awaitsAcknowledgement } from '../../messages/messageList';
import { useMessageReceipt } from '../../messages/useMessageReceipt';
import { targetLabel } from '../../messages/messageTarget';
import { formatTime } from '../../mission/missionArea';
import { useTheme } from '../../theme';
import { Badge } from '../Badge';
import { Button } from '../Button';
import { Notice } from '../Notice';
import { UrgencyBadge, urgencyLabel } from './UrgencyBadge';

function statusLine(message: OwnMessage): string | null {
  if (message.acknowledgedAt) return `אושרה, ${ltr(formatTime(message.acknowledgedAt))}`;
  if (message.readAt) return `נקראה, ${ltr(formatTime(message.readAt))}`;
  return null;
}

/**
 * One message from the commander (Fm11). Opening an unread one reports it read; a critical one shows "קראתי ומאשר" until
 * it is acknowledged (UC-F12, decision 27). The urgency shows in the border and the badge, never in color alone.
 */
export function MessageCard({ message }: { message: OwnMessage }) {
  const { color } = useTheme().theme;
  const receipt = useMessageReceipt();
  const unread = message.status === 'sent';
  const status = statusLine(message);
  const awaitingAck = awaitsAcknowledgement(message);
  const border = {
    normal: { borderColor: color.border, borderWidth: 1 },
    important: { borderColor: color.warning, borderWidth: stroke.strokeStrong },
    critical: { borderColor: color.danger, borderWidth: stroke.strokeStrong },
  }[message.urgency];
  // An unread message shows a short preview until it is opened; critical ones are open, they ask for an answer.
  const preview = unread && !message.requiresAcknowledgement;
  const sentAt = ltr(formatTime(message.sentAt));

  const content = (
    <>
      <View style={styles.head}>
        {message.urgency === 'normal' ? null : <UrgencyBadge urgency={message.urgency} />}
        <Text style={[typography.fieldMeta, styles.fill, { color: color.inkSecondary }]}>
          {awaitingAck ? `${sentAt}, דחופה לאישור` : sentAt}
        </Text>
        {unread ? <Badge label="חדשה" tone="accent" dot /> : null}
      </View>
      <Text numberOfLines={preview ? 2 : undefined} style={[typography.fieldBody, { color: color.ink }]}>
        {message.body}
      </Text>
      <Text style={[typography.fieldMeta, { color: color.inkMuted }]}>
        {`${isolate(message.sender.name)}, מנהל מסע · ${targetLabel(message.target)}`}
      </Text>
      {status ? <Text style={[typography.fieldMeta, { color: color.inkMuted }]}>{status}</Text> : null}
    </>
  );

  return (
    <View
      accessibilityLabel={`הודעה ${urgencyLabel[message.urgency]}`}
      style={[styles.card, border, { backgroundColor: color.surfaceSunken }]}
    >
      {unread ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`פתח הודעה ${urgencyLabel[message.urgency]}`}
          disabled={receipt.isPending}
          onPress={() => receipt.send({ messageId: message.id, receipt: 'read' })}
          style={styles.content}
        >
          {content}
        </Pressable>
      ) : (
        <View style={styles.content}>{content}</View>
      )}
      {awaitingAck ? (
        <>
          {receipt.isError && receipt.variables?.receipt === 'acknowledged' ? (
            <Notice icon="alert" tone="warn" live>
              האישור לא נשלח. נסו שוב.
            </Notice>
          ) : null}
          <Button
            label="קראתי ומאשר"
            variant="primary"
            size="xl"
            block
            icon="check"
            disabled={receipt.isPending}
            onPress={() => receipt.send({ messageId: message.id, receipt: 'acknowledged' })}
          />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.radiusLg, padding: spacing.space6, gap: spacing.space4 },
  content: { gap: spacing.space4 },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.space4 },
  fill: { flex: 1 },
});
