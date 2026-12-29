import type { QueryClient } from '@tanstack/react-query';
import type { OwnMessage } from '@trace/schemas';
import { useEffect } from 'react';
import { sendReceipt } from '../useMessageReceipt';

/**
 * Reports a message read once it is shown in full without the searcher opening it (UC-F12 step 2). A report that does
 * not get through is left to the confirmation, which also marks the message read.
 */
export function useReadReceipt(queryClient: QueryClient, message: OwnMessage | null): void {
  const unread = message?.status === 'sent' ? message.id : null;
  useEffect(() => {
    if (unread) sendReceipt(queryClient, { messageId: unread, receipt: 'read' }).catch(() => undefined);
  }, [unread, queryClient]);
}
