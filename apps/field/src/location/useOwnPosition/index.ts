import type { LngLat } from '@trace/geo';
import { Accuracy, getForegroundPermissionsAsync, watchPositionAsync } from 'expo-location';
import { useEffect, useState } from 'react';

/** A move smaller than this changes nothing drawn around the searcher's dot. Technical. */
const MOVE_METERS = 10;

/**
 * Where the searcher stands now, while `enabled` and location is already allowed; it never asks for permission. Null
 * until the phone gives a position. It only places things on the map: tracking is separate.
 */
export function useOwnPosition(
  enabled: boolean,
  /** A change in it looks again: location may have been allowed since. */
  retryKey?: string | null,
): LngLat | null {
  const [position, setPosition] = useState<LngLat | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    let stop: (() => void) | undefined;
    void (async () => {
      try {
        if (!(await getForegroundPermissionsAsync()).granted) return;
        const watch = await watchPositionAsync(
          { accuracy: Accuracy.Balanced, distanceInterval: MOVE_METERS },
          ({ coords }) => {
            if (active) setPosition([coords.longitude, coords.latitude]);
          },
        );
        // The screen may have closed while the watch was starting.
        if (active) stop = () => watch.remove();
        else watch.remove();
      } catch {
        // No position: nothing moves.
      }
    })();
    return () => {
      active = false;
      stop?.();
    };
  }, [enabled, retryKey]);
  return enabled ? position : null;
}
