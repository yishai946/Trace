import type { CameraRef } from '@maplibre/maplibre-react-native';
import type { Bounds } from '@trace/geo';
import { useCallback, useEffect, useRef } from 'react';
import { framePadding } from './framePadding';

/**
 * Moves the map's camera back to the mission area on the searcher's request. The camera follows the
 * area on its own through the `bounds` of the declarative `<Camera>`.
 */
export function useCameraControls(bounds: Bounds | null, overlays = false, assignmentKey: string | null = null) {
  const camera = useRef<CameraRef>(null);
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
  }, [fit, overlays, assignmentKey]);

  return { camera, showArea: hasBounds ? showArea : null };
}
