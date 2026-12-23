import type { AddActions } from '../../map/MissionMap';

interface Input {
  /** The mission is live, there is a connection and no boundary is being reshaped. */
  access: { canToggleSighting: boolean };
  startAddSighting: () => void;
}

/** What the map's "+" menu can start; an action that cannot run now has no handler, so the menu disables it. */
export function addActions({ access, startAddSighting }: Input): AddActions {
  return { onSighting: access.canToggleSighting ? startAddSighting : undefined };
}
