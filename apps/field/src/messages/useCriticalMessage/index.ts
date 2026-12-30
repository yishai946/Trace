import type { OwnMessage } from '@trace/schemas';
import { useGlobalSearchParams, usePathname } from 'expo-router';
import { routes } from '../../navigation/routes';
import { isSosPath } from '../../navigation/sosPath';
import { ownActiveSos } from '../../sos/sosList';
import { useMissionSos } from '../../sos/useMissionSos';
import { useSession } from '../../state/session';
import { useOwnCriticalAcks } from '../criticalAck';
import { useMissionMessages } from '../useMissionMessages';

export interface CriticalMessageState {
  /** The newest critical message the searcher has not confirmed, or null. */
  message: OwnMessage | null;
  /** Every critical message still waiting, that one included. */
  waitingIds: string[];
  /**
   * Where to show it: over the whole app, or as a floating card while the searcher's own SOS is active. Nowhere on the
   * SOS screen itself, where nothing may be in the way of the hold, after the searcher's activity ended, and, with an
   * active SOS, on the commander's side of the messages tab, which already has the message and its confirmation.
   */
  placement: 'screen' | 'card' | null;
  /** A confirmation of this searcher has not reached the server yet. */
  unsent: boolean;
  /** The message cards on the screen already say so, each on its own message (the messages tab, commander's side). */
  unsentOnScreen: boolean;
}

export function useCriticalMessage(): CriticalMessageState {
  const { data } = useMissionMessages();
  const own = useOwnCriticalAcks();
  const participation = useSession((s) => s.participation);
  const sos = useMissionSos();
  const pathname = usePathname();
  const { view } = useGlobalSearchParams<{ view?: string }>();
  const waiting = (data ?? []).filter((m) => m.requiresAcknowledgement && m.status !== 'acknowledged' && !own[m.id]);
  const message = waiting[0] ?? null;
  const hidden = !message || isSosPath(pathname) || participation?.status === 'ended';
  // The alerts side of the messages tab has no message cards, so it keeps the floating ones.
  const onMessageCards = pathname === routes.messages && view !== 'alerts';
  const card = onMessageCards ? null : 'card';
  const failed = Object.keys(own).filter((id) => own[id]?.failed);
  const placement = hidden ? null : ownActiveSos(sos.data ?? [], participation?.id) ? card : 'screen';
  return {
    message,
    waitingIds: waiting.map((m) => m.id),
    placement,
    unsent: failed.length > 0,
    unsentOnScreen: onMessageCards && failed.every((id) => data?.some((m) => m.id === id)),
  };
}
