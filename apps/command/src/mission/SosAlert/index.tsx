import type { Sos } from '@trace/schemas';
import { ActiveSosAlert } from './ActiveSosAlert';
import { SosUnknownAlert } from './SosUnknownAlert';

export interface SosAlertProps {
  /** Newest first, as the API returns them. Undefined while they load or when they could not be loaded. */
  sos: Sos[] | undefined;
  onOpen: () => void;
  /** The SOS could not be loaded or refreshed: whether one is active is not known (decision 24). */
  failed?: boolean;
  onRetry?: () => void;
  /** The phone: smaller, under the top bar. */
  compact?: boolean;
}

/**
 * The critical SOS alert (UC-C14, decision 24): identity, polygon, time and the location itself, shown while at least
 * one SOS is active, so it survives a reload and is gone once every SOS is closed. Several are counted and the newest
 * is described. When loading the SOS fails with an answer from the server it says so and offers a retry; with no answer
 * at all the "לא Live" indicator is enough (`alertsUnknownSos`).
 */
export function SosAlert({ sos, onOpen, failed, onRetry, compact }: SosAlertProps) {
  return (
    <>
      <ActiveSosAlert sos={sos ?? []} onOpen={onOpen} compact={compact} />
      {failed && <SosUnknownAlert onRetry={onRetry} compact={compact} />}
    </>
  );
}
