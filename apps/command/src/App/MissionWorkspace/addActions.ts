import type { AddActions } from '../../map/MissionMap';

interface Input {
  /** The mission is live, there is a connection and no boundary is being reshaped. */
  access: { canToggleSighting: boolean };
  startAddSighting: (asLkp: boolean) => void;
  onRallyClose: () => void;
}

/** What the map's "+" menu can start; an action that cannot run now has no handler, so the menu disables it. */
export function addActions({ access, startAddSighting, onRallyClose }: Input): AddActions {
  // One flow at a time: a map click goes to the rally point first, so adding a sighting puts the rally panel away.
  const addSighting = (asLkp: boolean) => () => {
    onRallyClose();
    startAddSighting(asLkp);
  };
  return {
    onSighting: access.canToggleSighting ? addSighting(false) : undefined,
    onLastSeen: access.canToggleSighting ? addSighting(true) : undefined,
  };
}
