import { useEffect } from 'react';

export interface BoundaryEditRequest {
  /** The polygon whose boundary the search areas page asked to edit; null when nothing was asked. */
  id: string | null;
  onHandled: () => void;
}

/** The selected polygon (the request opened it) and how to start editing its boundary. */
interface Selection {
  selectedId: string | null;
  startBoundaryEdit: () => void;
}

/**
 * Starts the boundary edit once for a request from the search areas page; a request that cannot run now (another
 * polygon selected, the mission ended, no connection) is dropped.
 */
export function useBoundaryEditRequest({ id, onHandled }: BoundaryEditRequest, polygon: Selection, canEdit: boolean) {
  const { selectedId, startBoundaryEdit } = polygon;
  useEffect(() => {
    if (id === null) return;
    if (canEdit && id === selectedId) startBoundaryEdit();
    onHandled();
  }, [id, selectedId, canEdit, startBoundaryEdit, onHandled]);
}
