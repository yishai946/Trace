import type { AddActions } from '../../map/MissionMap';

/**
 * What the map's "+" menu can start; an action that cannot run now has no handler, so the menu disables it.
 * `canAddSighting`: the mission is live, there is a connection and no boundary is being reshaped.
 * `rallyBlocked`: the mission ended or there is no connection.
 */
export function addActions(
  canAddSighting: boolean,
  rallyBlocked: boolean,
  startAddSighting: (asLkp: boolean) => void,
  onRallyOpen: () => void,
): AddActions {
  return {
    onSighting: canAddSighting ? () => startAddSighting(false) : undefined,
    onLastSeen: canAddSighting ? () => startAddSighting(true) : undefined,
    onRallyPoint: rallyBlocked ? undefined : onRallyOpen,
  };
}
