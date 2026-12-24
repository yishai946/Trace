import type { LngLat } from '@trace/geo';
import {
  Accuracy,
  getCurrentPositionAsync,
  getForegroundPermissionsAsync,
  hasServicesEnabledAsync,
  requestForegroundPermissionsAsync,
} from 'expo-location';
import { useCallback, useEffect, useState } from 'react';

export interface CurrentFix {
  position: LngLat;
  accuracy: number | null;
  /** Milliseconds since the epoch, when the phone took the fix. */
  at: number;
}

interface CurrentFixState {
  state: 'locating' | 'ready' | 'unavailable';
  fix: CurrentFix | null;
  /** Why it is `unavailable`: not allowed, location switched off, or it is on and the phone found no fix. */
  reason?: 'denied' | 'off' | 'no-fix';
}

/** Tells apart a phone with location switched off from one that just found no fix. */
async function missReason(): Promise<'off' | 'no-fix'> {
  const on = await hasServicesEnabledAsync().catch(() => true);
  return on === false ? 'off' : 'no-fix';
}

/** How long the phone gets to give a fix before the state becomes `unavailable`. */
export const FIX_TIMEOUT_MS = 15_000;

/**
 * The searcher's position, taken once when the screen opens (a sighting UC-F10, a report UC-F09). When location is denied or the phone
 * gives no fix the state is `unavailable`, and the screen asks for a point on the map instead. With `prompt: false` it
 * never asks for permission: a screen that only uses the fix as a hint (distances, UC-F11) takes it if already granted.
 */
export function useCurrentFix({ prompt = true }: { prompt?: boolean } = {}): CurrentFixState & { retry: () => void } {
  const [result, setResult] = useState<CurrentFixState>({ state: 'locating', fix: null });
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => {
    setResult({ state: 'locating', fix: null });
    setAttempt((n) => n + 1);
  }, []);
  useEffect(() => {
    let active = true;
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // The first result wins: a fix after the timeout, or the timeout after a fix, is ignored.
    const finish = (next: CurrentFixState) => {
      if (!active || settled) return;
      settled = true;
      clearTimeout(timer);
      setResult(next);
    };
    void (async () => {
      const unavailable = async () => finish({ state: 'unavailable', fix: null, reason: await missReason() });
      try {
        let permission = await getForegroundPermissionsAsync();
        if (!permission.granted && prompt) permission = await requestForegroundPermissionsAsync();
        if (!permission.granted) return finish({ state: 'unavailable', fix: null, reason: 'denied' });
        // The time limit is for the phone to find a fix, not for the person to answer the permission prompt.
        timer = setTimeout(() => void unavailable(), FIX_TIMEOUT_MS);
        const { coords, timestamp } = await getCurrentPositionAsync({ accuracy: Accuracy.High });
        finish({
          state: 'ready',
          fix: { position: [coords.longitude, coords.latitude], accuracy: coords.accuracy ?? null, at: timestamp },
        });
      } catch {
        await unavailable();
      }
    })();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [prompt, attempt]);
  return { ...result, retry };
}
