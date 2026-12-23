import type { CameraRef } from '@maplibre/maplibre-react-native';
import {
  Accuracy,
  getCurrentPositionAsync,
  getForegroundPermissionsAsync,
  getLastKnownPositionAsync,
  requestForegroundPermissionsAsync,
} from 'expo-location';
import { useCallback, useEffect, useState, type RefObject } from 'react';

/** The zoom at which the searcher sees where they stand. */
const LOCATE_ZOOM = 16;

/** The fix asked for now, or else the phone's last one: a phone that knows where it is must not say it does not. */
async function position() {
  try {
    return await getCurrentPositionAsync({ accuracy: Accuracy.High });
  } catch {
    return getLastKnownPositionAsync();
  }
}

/**
 * The searcher's own place on the map: whether to draw their dot (only with location already allowed: opening the map
 * asks for nothing), and moving the camera to them on request. `active` is off on maps without controls.
 */
export function useCenterOnMe(camera: RefObject<Pick<CameraRef, 'easeTo'> | null>, active: boolean) {
  const [locateError, setLocateError] = useState<string | null>(null);
  const [showsUser, setShowsUser] = useState(false);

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
      const found = await position();
      if (!found) return setLocateError('לא ניתן לאתר אותך כרגע');
      const { longitude, latitude } = found.coords;
      camera.current?.easeTo({ center: [longitude, latitude], zoom: LOCATE_ZOOM, duration: 400 });
    } catch {
      setLocateError('לא ניתן לאתר אותך כרגע');
    }
  }, [camera]);

  return { locateError, showsUser, centerOnMe };
}
