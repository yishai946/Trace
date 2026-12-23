import { useEffect } from 'react';

interface Input {
  /** The sighting a notification or an arrival asked to open; null when nothing was asked. */
  id: string | null;
  /** Opens the sightings panel on the sighting. */
  show: (sightingId: string) => void;
  onHandled: () => void;
}

/** Opens the sightings panel on one sighting once for a request from a notification or a banner, then clears it. */
export function useSightingRequest({ id, show, onHandled }: Input) {
  useEffect(() => {
    if (id === null) return;
    show(id);
    onHandled();
  }, [id, show, onHandled]);
}
