import { useQueryClient } from '@tanstack/react-query';
import { usePathname, useRouter } from 'expo-router';
import { useState } from 'react';
import { useAlerts, type FieldAlert } from '../../alerts';
import { confirmCritical, retryCritical } from '../../messages/criticalAck';
import { useCriticalMessage } from '../../messages/useCriticalMessage';
import { openScreen } from '../../navigation/navigate';
import { routes } from '../../navigation/routes';
import { isSosPath } from '../../navigation/sosPath';
import { Button } from '../Button';
import type { Card } from './AlertCard';

/**
 * What waits to be said, the most pressing first: an SOS sent to the searcher, a critical message that may not cover
 * the screen, a confirmation that did not get through, then the other alerts, newest first. On the SOS screen only
 * another searcher's SOS is shown.
 */
export function useAlertCards(): Card[] {
  const router = useRouter();
  const queryClient = useQueryClient();
  const onSos = isSosPath(usePathname());
  const alerts = useAlerts((s) => s.alerts);
  const dismiss = useAlerts((s) => s.dismiss);
  const critical = useCriticalMessage();
  const [hidUnsent, setHidUnsent] = useState(false);
  // A later failure is said again.
  if (hidUnsent && !critical.unsent) setHidUnsent(false);

  const fromAlert = ({ id, kind, title, text, href }: FieldAlert): Card => ({
    key: id,
    icon: kind === 'sos' ? 'sos' : kind === 'message' ? 'messages' : 'alert',
    text: `${title}: ${text}`,
    lines: kind === 'message' ? 2 : undefined,
    actions: (
      <>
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
      </>
    ),
  });
  const sos = alerts.filter((a) => a.kind === 'sos').map(fromAlert);
  if (onSos) return sos;

  const own: Card[] = [];
  const { message, waitingIds, placement, unsent, unsentOnScreen } = critical;
  if (message && placement === 'card') {
    own.push({
      key: 'critical',
      icon: 'alert',
      text: `הודעה קריטית מהמנהל: ${message.body}`,
      // A long message must not push "קראתי ומאשר" off the screen; "פתח" shows it in full.
      lines: 3,
      actions: (
        <>
          <Button label="קראתי ומאשר" size="md" onPress={() => void confirmCritical(queryClient, message.id)} />
          <Button label="פתח" variant="ghost" onPress={() => openScreen(router, routes.messages)} />
        </>
      ),
    });
  }
  if (unsent && !unsentOnScreen && !hidUnsent) {
    own.push({
      key: 'unsent',
      icon: 'alert',
      text: 'האישור להודעה הקריטית עוד לא נשלח. הוא יישלח שוב כשתהיה קליטה.',
      actions: (
        <>
          <Button label="שלח עכשיו" size="md" onPress={() => retryCritical(queryClient)} />
          <Button label="סגור" variant="ghost" onPress={() => setHidUnsent(true)} />
        </>
      ),
    });
  }
  // A critical message is not said twice: it has its own screen or card until it is confirmed.
  const others = alerts.filter((a) => a.kind !== 'sos' && !waitingIds.some((id) => a.id === `message-${id}`));
  return [...sos, ...own, ...others.map(fromAlert)];
}
