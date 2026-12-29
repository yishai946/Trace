import type { AddActions } from '../../map/MissionMap';
import { useAddSightingRequest } from './useAddSightingRequest';
import { useNewAreaRequest, type NewAreaRequest } from './useNewAreaRequest';
import { useBoundaryEditRequest, type BoundaryEditRequest } from './useBoundaryEditRequest';
import { useSightingRequest, type SightingRequest } from './useSightingRequest';

/** What another page, a notification or an arrival asked the map to do once it opens. */
export interface WorkspaceRequests {
  /** The Sightings page asked to add a sighting: the add form opens once, and the request is cleared. */
  addSighting: { requested: boolean; onHandled: () => void };
  /** A notification or an arrival asked to open this sighting: the panel shows it once, and the request is cleared. */
  sighting: { request: SightingRequest | null; onHandled: () => void };
  /** The search areas page asked to edit this polygon's boundary: the edit starts once, and the request is cleared. */
  boundaryEdit: BoundaryEditRequest;
  /** The search areas page asked for a new area, drawn or divided. */
  newArea: NewAreaRequest;
}

interface Handlers {
  /** Opens the add form; missing when it cannot open now. */
  add: AddActions;
  slot: { reveal: (request: SightingRequest) => void };
  polygon: Parameters<typeof useBoundaryEditRequest>[1];
  access: { canEditPolygons: boolean };
}

/** Runs each request once, as the map opens. Returns the map's actions, with the drawing the map itself starts. */
export function useWorkspaceRequests(requests: WorkspaceRequests, { add, slot, polygon, access }: Handlers) {
  useAddSightingRequest({ start: add.onSighting, ...requests.addSighting });
  useSightingRequest({ show: slot.reveal, ...requests.sighting });
  useBoundaryEditRequest(requests.boundaryEdit, polygon, access.canEditPolygons);
  useNewAreaRequest(requests.newArea, add.onSmartSplit);
  const { kind, onHandled } = requests.newArea;
  return { ...add, drawRequest: { requested: kind === 'draw', onHandled } };
}
