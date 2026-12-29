import { useCallback, useRef } from 'react';

/**
 * Lets one send through until it settles. A mutation's `isPending` shows only after a render, which a double click
 * can beat. `send` gets the callback to call when the request has settled; `release` is for a caller that learns of
 * the end some other way.
 */
export function useSendOnce() {
  const sending = useRef(false);
  const release = useCallback(() => {
    sending.current = false;
  }, []);
  const isSending = useCallback(() => sending.current, []);
  const sendOnce = useCallback(
    (send: (settled: () => void) => void) => {
      if (sending.current) return;
      sending.current = true;
      send(release);
    },
    [release],
  );
  return { sendOnce, release, isSending };
}
