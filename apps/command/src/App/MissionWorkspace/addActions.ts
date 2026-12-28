import type { AddActions } from '../../map/MissionMap';

interface Input {
  /** The mission is live, there is a connection and no boundary is being reshaped. */
  access: { canToggleSighting: boolean; canEditPolygons: boolean };
  startAddSighting: () => void;
  /** The division into areas opens on the smart split, and only while there is a probability map. */
  smartSplit: { hasMap: boolean; start: () => void };
}

/** What the map's "+" menu can start; an action that cannot run now has no handler, so the menu disables it. */
export function addActions({ access, startAddSighting, smartSplit }: Input): AddActions {
  return {
    onSighting: access.canToggleSighting ? startAddSighting : undefined,
    onSmartSplit: access.canEditPolygons && smartSplit.hasMap ? smartSplit.start : undefined,
  };
}
