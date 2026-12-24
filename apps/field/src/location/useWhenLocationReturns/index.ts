import { useEffect } from 'react';
import { hasGps } from '../../tracking/gpsStatus';

/** How often, while watched, the phone is asked whether location is back on. Technical. */
export const LOCATION_CHECK_MS = 3_000;

/** While `watching`, calls `onBack` each time location, seen to be off or not allowed, works again. */
export function useWhenLocationReturns(watching: boolean, onBack: () => void) {
  useEffect(() => {
    if (!watching) return;
    let wasOff = false;
    const check = async () => {
      const on = await hasGps().catch(() => null);
      if (on === false) wasOff = true;
      else if (on && wasOff) {
        wasOff = false;
        onBack();
      }
    };
    void check();
    const timer = setInterval(() => void check(), LOCATION_CHECK_MS);
    return () => clearInterval(timer);
  }, [watching, onBack]);
}
