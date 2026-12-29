import { useEffect } from 'react';

/** A new area drawn by hand, or the division of the search into areas. */
export type NewAreaKind = 'draw' | 'divide';

export interface NewAreaRequest {
  /** What the search areas page asked for; null when nothing was asked. */
  kind: NewAreaKind | null;
  onHandled: () => void;
}

/**
 * Opens the division into areas once for a request from the search areas page; one that cannot run now is dropped. A
 * request to draw is the map's to take: the drawing tool is its own state.
 */
export function useNewAreaRequest({ kind, onHandled }: NewAreaRequest, divide: (() => void) | undefined) {
  useEffect(() => {
    if (kind !== 'divide') return;
    divide?.();
    onHandled();
  }, [kind, divide, onHandled]);
}
