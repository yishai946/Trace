import { watchHeadingAsync, type LocationSubscription } from 'expo-location';
import { useEffect, useState } from 'react';

/**
 * Whether the phone can tell which way it faces. A phone without a compass never gives a reading, and the dot then
 * stays plain: MapLibre's heading mode would point its triangle north. The dot is shown only with location already
 * allowed, so this asks for nothing.
 */
export function useHasHeading(): boolean {
  const [hasHeading, setHasHeading] = useState(false);

  useEffect(() => {
    if (hasHeading) return;
    let done = false;
    let subscription: LocationSubscription | undefined;
    const stop = () => {
      done = true;
      subscription?.remove();
      subscription = undefined;
    };
    void watchHeadingAsync(() => {
      if (done) return;
      setHasHeading(true);
      stop();
    })
      .then((next) => {
        if (done) next.remove();
        else subscription = next;
      })
      // Without the compass there is no triangle, and nothing for the searcher to do about it.
      .catch(() => {});
    return stop;
  }, [hasHeading]);

  return hasHeading;
}
