import type { Mission, Participant } from '@trace/schemas';
import { RemovalActions } from '../../../mission/RemovalActions';
import { useSearcherActions } from '../../../mission/useSearcherActions';

/** The removal buttons of the searcher open over the map. */
export function SearcherRemoval({ mission, searcher }: { mission: Mission; searcher: Participant }) {
  const actions = useSearcherActions(mission, true);
  return (
    <RemovalActions
      searcher={searcher}
      onUnassign={actions.assigning ? undefined : actions.onUnassign}
      onEnd={actions.assigning ? undefined : actions.onEnd}
      error={actions.assignError}
    />
  );
}
