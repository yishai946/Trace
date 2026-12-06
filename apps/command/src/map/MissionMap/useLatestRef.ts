import { useLayoutEffect, useRef, type MutableRefObject } from 'react';

/** The latest value in a ref, for map callbacks that are registered once and must not read a stale prop. */
export function useLatestRef<T>(value: T): MutableRefObject<T> {
  const ref = useRef(value);
  useLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
}
