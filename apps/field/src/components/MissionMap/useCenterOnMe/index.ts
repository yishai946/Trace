import type { CameraRef } from '@maplibre/maplibre-react-native';
import {
  Accuracy,
  getCurrentPositionAsync,
  getForegroundPermissionsAsync,
  getLastKnownPositionAsync,
  requestForegroundPermissionsAsync,
} from 'expo-location';
import { useCallback, useEffect, useState, type RefObject } from 'react';
import { FIX_TIMEOUT_MS } from '../../../location/useCurrentFix';
import { useWhenLocationReturns } from '../../../location/useWhenLocationReturns';

/** The zoom at which the searcher sees where they stand. */
const LOCATE_ZOOM = 16;

/**
 * The fix asked for now, or else the phone's last one: a phone that knows where it is must not say it does not. A fix
 * that takes too long counts as none, so the button never stays silent (indoors the request may not settle at all).
 */
async function position() {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('no fix in time')), FIX_TIMEOUT_MS);
  });
  try {
    return await Promise.race([getCurrentPositionAsync({ accuracy: Accuracy.High }), timeout]);
  } catch {
    return getLastKnownPositionAsync();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * The searcher's own place on the map: whether to draw their dot (only with location already allowed: opening the map
 * asks for nothing), and moving the camera to them on request. `active` is off on maps without controls.
 */
export function useCenterOnMe(camera: RefObject<Pick<CameraRef, 'easeTo'> | null>, active: boolean) {
  const [locateError, setLocateError] = useState<string | null>(null);
  const [showsUser, setShowsUser] = useState(false);
  const [locating, setLocating] = useState(false);
  const clearError = useCallback(() => setLocateError(null), []);
  useWhenLocationReturns(locateError !== null, clearError);

  useEffect(() => {
    if (!active) return;
    let mounted = true;
    void getForegroundPermissionsAsync()
      .then(({ granted }) => {
        if (mounted && granted) setShowsUser(true);
      })
      // Without an answer there is no dot, and "מרכז אליי" still asks and reports.
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [active]);

  const centerOnMe = useCallback(async () => {
    setLocateError(null);
    try {
      const permission = await requestForegroundPermissionsAsync();
      if (!permission.granted) return setLocateError('אין הרשאת מיקום');
      setShowsUser(true);
      setLocating(true);
      const found = await position();
      if (!found) return setLocateError('לא ניתן לאתר אותך כרגע');
      const { longitude, latitude } = found.coords;
      camera.current?.easeTo({ center: [longitude, latitude], zoom: LOCATE_ZOOM, duration: 400 });
    } catch {
      setLocateError('לא ניתן לאתר אותך כרגע');
    } finally {
      setLocating(false);
    }
  }, [camera]);

  return { locateError, locating, showsUser, centerOnMe };
}
