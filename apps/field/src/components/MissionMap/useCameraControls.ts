import type { CameraRef } from '@maplibre/maplibre-react-native';
import type { Bounds } from '@trace/geo';
import { getCurrentPositionAsync, requestForegroundPermissionsAsync } from 'expo-location';
import { useCallback, useEffect, useRef, useState } from 'react';
import { framePadding } from './framePadding';

/** The zoom at which the searcher sees where they stand. */
const LOCATE_ZOOM = 16;

/**
 * Moves the map's camera on the searcher's request: to their position, or back to the mission area. The camera follows the
 * area on its own through the `bounds` of the declarative `<Camera>`.
 */
export function useCameraControls(bounds: Bounds | null, overlays = false) {
  const camera = useRef<CameraRef>(null);
  const [locateError, setLocateError] = useState<string | null>(null);
  // The bounds' numbers, not their array identity: the area is rebuilt on every refetch.
  const [west, south, east, north] = bounds ?? [];
  const hasBounds = bounds !== null;

  const fit = useCallback(
    (duration: number) => {
      if (west === undefined || south === undefined || east === undefined || north === undefined) return;
      camera.current?.fitBounds([west, south, east, north], { duration, padding: framePadding(overlays) });
    },
    [west, south, east, north, overlays],
  );

  const showArea = useCallback(() => fit(400), [fit]);

  // A new assignment or a changed boundary moves the area: show it again, also when the searcher had panned away.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else if (overlays) fit(400);
  }, [fit, overlays]);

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
