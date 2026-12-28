import type { AddActions } from '../../map/MissionMap';

interface Input {
  /** The mission is live, there is a connection and no boundary is being reshaped. */
  access: { canToggleSighting: boolean; canEditPolygons: boolean };
  startAddSighting: () => void;
  /** The recommended-area proposal: it can be opened only while there is a probability map. */
  recommended: { hasMap: boolean; start: () => void };
  /** The smart split: it can be opened only while there is a probability map. */
  smartSplit: { hasMap: boolean; start: () => void };
}

/** What the map's "+" menu can start; an action that cannot run now has no handler, so the menu disables it. */
export function addActions({ access, startAddSighting, recommended, smartSplit }: Input): AddActions {
  return {
    onSighting: access.canToggleSighting ? startAddSighting : undefined,
    onRecommended: access.canEditPolygons && recommended.hasMap ? recommended.start : undefined,
    onSmartSplit: access.canEditPolygons && smartSplit.hasMap ? smartSplit.start : undefined,
  };
}
