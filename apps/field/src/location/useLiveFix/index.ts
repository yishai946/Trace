import { Accuracy, getForegroundPermissionsAsync, watchPositionAsync } from 'expo-location';
import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import type { CurrentFix } from '../useCurrentFix';

/** How often Android gives a position while watched; the same sampling as tracking (decision 101). */
const SAMPLE_INTERVAL_MS = 5_000;

/**
 * Where the searcher stands now, for a screen that stays mounted between visits (the tabs): the position is followed
 * only while the screen is in front, and forgotten when it is left or the app goes to the background, so one from an
 * earlier visit is never taken for the current one (#761). It never asks for the permission. Null until the phone gives
 * a position.
 */
export function useLiveFix(): CurrentFix | null {
  const focused = useIsFocused();
  const [fix, setFix] = useState<CurrentFix | null>(null);
  useEffect(() => {
    if (!focused) return;
    let stop = () => {};
    let left = false;
    const watch = () => {
      stop();
      let active = true;
      let remove: (() => void) | undefined;
      stop = () => {
        active = false;
        remove?.();
        setFix(null);
      };
      void (async () => {
        try {
          if (!(await getForegroundPermissionsAsync()).granted || !active) return;
          const subscription = await watchPositionAsync(
            {
              accuracy: Accuracy.High,
              distanceInterval: 0,
              timeInterval: SAMPLE_INTERVAL_MS,
              // Android's "turn on location accuracy" dialog sends the app to the background, so closing it would open
              // it again and again, over the SOS button.
              mayShowUserSettingsDialog: false,
            },
            ({ coords, timestamp }) => {
              if (!active) return;
              const position: CurrentFix['position'] = [coords.longitude, coords.latitude];
              setFix({ position, accuracy: coords.accuracy ?? null, at: timestamp });
            },
          );
          // The screen may have been left while the watch was starting.
          if (active) remove = () => subscription.remove();
          else subscription.remove();
        } catch {
          // No position: the caller says it is not available.
        }
      })();
    };
    watch();
    const appState = AppState.addEventListener('change', (state) => {
      // `inactive` (iOS: a system dialog, the control centre) is not leaving the app: the position stays.
      if (state === 'background') {
        left = true;
        stop();
      } else if (state === 'active' && left) {
        left = false;
        watch();
      }
    });
    return () => {
      appState.remove();
      stop();
    };
  }, [focused]);
  return fix;
}
