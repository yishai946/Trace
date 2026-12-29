import type { QueryClient } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';
import { create } from 'zustand';
import { useAlerts } from '../../alerts';
import { useConnectivity } from '../../connectivity';
import { onForeground } from '../../realtime/foreground';
import { useSession } from '../../state/session';
import { sendReceipt } from '../useMessageReceipt';

/** How long to wait before a confirmation that did not get through is sent again. */
export const RETRY_ACK_MS = 15_000;

export interface CriticalAck {
  missionId: string;
  /** Who confirmed: another searcher signing in on the phone still has to confirm for themselves. */
  participantId: string | undefined;
  sending: boolean;
  /** An attempt did not reach the server, and no later one has yet. */
  failed: boolean;
}

/**
 * The critical messages the searcher confirmed that the server does not know about yet (UC-F12, decision 27). Kept in
 * memory only: after a restart the server still asks, so the message is shown again.
 */
export const useCriticalAcks = create<{ entries: Record<string, CriticalAck> }>()(() => ({ entries: {} }));

/** The signed-in searcher's own confirmations that are still on their way, by message id. */
export function useOwnCriticalAcks(): Record<string, CriticalAck> {
  const entries = useCriticalAcks((s) => s.entries);
  const participantId = useSession((s) => s.participation?.id);
  return useMemo(
    () => Object.fromEntries(Object.entries(entries).filter(([, entry]) => entry.participantId === participantId)),
    [entries, participantId],
  );
}

function put(messageId: string, entry: CriticalAck | null) {
  useCriticalAcks.setState(({ entries }) => {
    const rest = Object.fromEntries(Object.entries(entries).filter(([id]) => id !== messageId));
    return { entries: entry ? { ...rest, [messageId]: entry } : rest };
  });
}

/**
 * "קראתי ומאשר": the message counts as confirmed on the phone at once, so a searcher without reception is never held
 * on it, and the confirmation is sent now and again until it gets through (`useCriticalAckRetry`).
 */
export async function confirmCritical(queryClient: QueryClient, messageId: string): Promise<void> {
  const { missionId, participation } = useSession.getState();
  const before = useCriticalAcks.getState().entries[messageId];
  if (!missionId || before?.sending) return;
  const entry = { missionId, participantId: participation?.id, sending: true, failed: before?.failed ?? false };
  put(messageId, entry);
  useAlerts.getState().dismiss(`message-${messageId}`);
  try {
    await sendReceipt(queryClient, { messageId, receipt: 'acknowledged' });
    put(messageId, null);
  } catch {
    put(messageId, { ...entry, sending: false, failed: true });
  }
}

/** Sends again what did not get through: only the signed-in searcher's own, for the mission they are in. */
export function retryCritical(queryClient: QueryClient): void {
  const { missionId, participation } = useSession.getState();
  for (const [messageId, entry] of Object.entries(useCriticalAcks.getState().entries)) {
    const own = entry.missionId === missionId && entry.participantId === participation?.id;
    if (entry.failed && own) void confirmCritical(queryClient, messageId);
  }
}

/** Retries after a while, when the connection is back and when the app is opened again. Mount it once. */
export function useCriticalAckRetry(queryClient: QueryClient): void {
  const online = useConnectivity((s) => s.online);
  const waiting = useCriticalAcks((s) => Object.values(s.entries).some((entry) => entry.failed));

  useEffect(() => {
    if (online) retryCritical(queryClient);
  }, [online, queryClient]);

  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => retryCritical(queryClient), RETRY_ACK_MS);
    const stop = onForeground(() => retryCritical(queryClient));
    return () => {
      clearInterval(timer);
      stop();
    };
  }, [waiting, queryClient]);
}
