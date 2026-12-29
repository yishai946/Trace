import { useRef } from 'react';

/**
 * Lets one send through until it settles. A mutation's `isPending` shows only after a render, which a double click
 * can beat. `send` gets the callback to call when the request has settled.
 */
export function useSendOnce() {
  const sending = useRef(false);
  return (send: (settled: () => void) => void) => {
    if (sending.current) return;
    sending.current = true;
    send(() => {
      sending.current = false;
    });
  };
}
