import { useEffect } from 'react';

export interface SightingRequest {
  /** A sighting, or the current LKP (`lkp`). */
  id: string;
  /** Picked in the sightings list, to look at on the map; else a notification or a banner asked to open it. */
  fromList: boolean;
}

interface Input {
  request: SightingRequest | null;
  show: (request: SightingRequest) => void;
  onHandled: () => void;
}

/** Shows the sighting once for a request from a list, a notification or a banner, then clears it. */
export function useSightingRequest({ request, show, onHandled }: Input) {
  useEffect(() => {
    if (request === null) return;
    show(request);
    onHandled();
  }, [request, show, onHandled]);
}
