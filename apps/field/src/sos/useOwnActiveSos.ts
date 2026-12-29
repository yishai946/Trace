import type { Sos } from '@trace/schemas';
import { useSession } from '../state/session';
import { ownActiveSos } from './sosList';
import { useMissionSos } from './useMissionSos';

/** The searcher's own SOS while it is active, on whatever screen they are. */
export function useOwnActiveSos(): Sos | null {
  const participantId = useSession((s) => s.participation?.id);
  return ownActiveSos(useMissionSos().data ?? [], participantId);
}
