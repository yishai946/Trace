import { useEffect, useRef } from 'react';

export interface DrawRequest {
  requested: boolean;
  onHandled: () => void;
}

/** Turns the drawing tool on once for a request from another page; a request that cannot run now is dropped. */
export function useDrawRequest(request: DrawRequest | undefined, disabled: boolean, start: () => void) {
  const startRef = useRef(start);
  useEffect(() => {
    startRef.current = start;
  });
  const { requested = false, onHandled } = request ?? {};
  useEffect(() => {
    if (!requested) return;
    if (!disabled) startRef.current();
    onHandled?.();
  }, [requested, disabled, onHandled]);
}
