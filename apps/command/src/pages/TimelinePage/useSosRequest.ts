import { useEffect, useState } from 'react';

/** The SOS whose entry was asked for, e.g. by its notification. */
export interface SosRequest {
  sosId: string;
}

/** Takes a request once: `show` runs for it, and the returned SOS id stays marked until the next one. */
export function useSosRequest(
  request: SosRequest | null | undefined,
  onDone: (() => void) | undefined,
  show: () => void,
) {
  const [seen, setSeen] = useState<SosRequest | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  // Adjusted while rendering, when the request changes (no effect needed).
  if (request !== undefined && request !== seen) {
    setSeen(request);
    if (request) {
      setFocused(request.sosId);
      show();
    }
  }
  useEffect(() => {
    if (request) onDone?.();
  }, [request, onDone]);
  return focused;
}
