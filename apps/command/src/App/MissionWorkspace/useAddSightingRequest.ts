import { useEffect } from 'react';

interface Input {
  /** The Sightings page asked to add a sighting. */
  requested: boolean;
  /** Opens the add form; missing when it cannot open now (the mission ended, no connection, a boundary being reshaped). */
  start: (() => void) | undefined;
  onHandled: () => void;
}

/** Opens the add-sighting form once for a request from another page; a request that cannot run now is dropped. */
export function useAddSightingRequest({ requested, start, onHandled }: Input) {
  useEffect(() => {
    if (!requested) return;
    start?.();
    onHandled();
  }, [requested, start, onHandled]);
}
