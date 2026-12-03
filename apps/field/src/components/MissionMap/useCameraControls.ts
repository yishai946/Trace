import type { CameraRef } from '@maplibre/maplibre-react-native';
import type { Bounds } from '@trace/geo';
import { getCurrentPositionAsync, requestForegroundPermissionsAsync } from 'expo-location';
import { useCallback, useEffect, useRef, useState } from 'react';

/** The zoom at which the searcher sees where they stand. */
const LOCATE_ZOOM = 16;

/**
 * Moves the map's camera on the searcher's request: to their position, or back to the mission area. The camera also
 * follows the area on its own when its bounds change (a new polygon assigned, the polygon's boundary edited).
 */
export function useCameraControls(bounds: Bounds | null) {
  const camera = useRef<CameraRef>(null);
  const [locateError, setLocateError] = useState<string | null>(null);
  // The bounds' numbers, not their array identity: the area is rebuilt on every refetch.
  const [west, south, east, north] = bounds ?? [];
  const hasBounds = bounds !== null;

  const fit = useCallback(
    (duration: number) => {
      if (west === undefined || south === undefined || east === undefined || north === undefined) return;
      camera.current?.fitBounds([west, south, east, north], { duration });
    },
    [west, south, east, north],
  );

  useEffect(() => fit(0), [fit]);

  const showArea = useCallback(() => fit(400), [fit]);

  const centerOnMe = useCallback(async () => {
    setLocateError(null);
    try {
      const permission = await requestForegroundPermissionsAsync();
      if (!permission.granted) return setLocateError('אין הרשאת מיקום');
      const { coords } = await getCurrentPositionAsync({});
      camera.current?.easeTo({ center: [coords.longitude, coords.latitude], zoom: LOCATE_ZOOM, duration: 400 });
    } catch {
      setLocateError('לא ניתן לאתר אותך כרגע');
    }
  }, []);

  return { camera, locateError, showArea: hasBounds ? showArea : null, centerOnMe };
}
