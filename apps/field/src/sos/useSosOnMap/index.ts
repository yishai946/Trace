import { create } from 'zustand';
import { useSession } from '../../state/session';
import { useOwnActiveSos } from '../useOwnActiveSos';

/** The SOS during which the searcher went back to the search actions; another SOS takes the map over again. */
const useSetAside = create<{ sosId: string | null }>(() => ({ sosId: null }));

/**
 * The searcher's active SOS while it takes over the map (#1151): the red notice and the calls in the sheet. Null
 * without one, before an assignment (that map has no sheet to take), and once the searcher went back to the search,
 * when the bar above the tabs says it instead.
 */
export function useSosOnMap() {
  const active = useOwnActiveSos();
  const assigned = useSession((s) => s.participation?.status === 'assigned');
  const setAside = useSetAside((s) => s.sosId);
  const sos = active && assigned && active.id !== setAside ? active : null;
  return { sos, backToSearch: () => useSetAside.setState({ sosId: sos?.id ?? null }) };
}
