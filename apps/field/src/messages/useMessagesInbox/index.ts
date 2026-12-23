import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { useNotificationCenter } from '../../notifications/center';
import { countNeedingAttention, needsAttention } from '../messageList';
import { useMissionMessages } from '../useMissionMessages';
import { sendReceipt } from '../useMessageReceipt';

/**
 * The mission's messages for the tab layout: reports `delivered` once for every message the phone now holds (also
 * when the searcher is on another tab, UC-F12), and counts the ones that still need the searcher for the tab badge.
 * A failed report is tried again with the next list. A message that no longer needs the searcher is also read in the
 * notifications.
 */
export function useMessagesInbox() {
  const queryClient = useQueryClient();
  const { data, dataUpdatedAt } = useMissionMessages();
  const reported = useRef(new Set<string>());
  const notifications = useNotificationCenter((s) => s.items);

  useEffect(() => {
    for (const message of data ?? []) {
      if (message.deliveredAt || reported.current.has(message.id)) continue;
      reported.current.add(message.id);
      sendReceipt(queryClient, { messageId: message.id, receipt: 'delivered' }).catch(() => {
        reported.current.delete(message.id);
      });
    }
    // `dataUpdatedAt`: a read that finds the same list still counts as "the next list".
  }, [data, dataUpdatedAt, queryClient]);

  // A message the searcher already read or confirmed is not "new" in the notifications either; `notifications`, since
  // the saved ones are restored after the messages may be in.
  useEffect(() => {
    const { handle } = useNotificationCenter.getState();
    for (const message of data ?? []) {
      if (!needsAttention(message)) handle(`message-${message.id}`);
    }
  }, [data, notifications]);

  return { unread: countNeedingAttention(data ?? []) };
}
