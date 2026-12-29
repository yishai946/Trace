import type { CameraRef } from '@maplibre/maplibre-react-native';
import type { Bounds } from '@trace/geo';
import { useCallback, useEffect, useRef } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { framePadding } from './framePadding';

/**
 * Moves the map's camera back to the mission area on the searcher's request. The camera follows the
 * area on its own through the `bounds` of the declarative `<Camera>`, and frames it again when the map's height changes,
 * as when the sheet under it opens: the first frame would leave part of the area cut off (#1210).
 */
export function useCameraControls(
  bounds: Bounds | null,
  overlays = false,
  assignmentKey: string | null = null,
  /** The searcher's own polygon, which "חזור לפוליגון" frames instead of the whole area. */
  ownBounds: Bounds | null = null,
) {
  const camera = useRef<CameraRef>(null);
  // The bounds' numbers, not their array identity: the area is rebuilt on every refetch.
  const [west, south, east, north] = bounds ?? [];
  const hasBounds = bounds !== null;

  // Once the searcher looks elsewhere the map stays there, until they ask for the area or it changes.
  const elsewhere = useRef(false);
  const lookElsewhere = useCallback(() => {
    elsewhere.current = true;
  }, []);

  const fit = useCallback(
    (duration: number) => {
      elsewhere.current = false;
      if (west === undefined || south === undefined || east === undefined || north === undefined) return;
      camera.current?.fitBounds([west, south, east, north], { duration, padding: framePadding(overlays) });
    },
    [west, south, east, north, overlays],
  );

  const [ownWest, ownSouth, ownEast, ownNorth] = ownBounds ?? [];
  const showArea = useCallback(() => {
    if (ownWest === undefined || ownSouth === undefined || ownEast === undefined || ownNorth === undefined) {
      return fit(400);
    }
    elsewhere.current = false;
    camera.current?.fitBounds([ownWest, ownSouth, ownEast, ownNorth], {
      duration: 400,
      padding: framePadding(overlays),
    });
  }, [fit, overlays, ownWest, ownSouth, ownEast, ownNorth]);

  // A new assignment or a changed boundary moves the area: show it again, also when the searcher had panned away.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else if (overlays) fit(400);
  }, [fit, overlays, assignmentKey]);

  const height = useRef<number | null>(null);
  const onLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const before = height.current;
      height.current = event.nativeEvent.layout.height;
      if (overlays && before !== null && before !== height.current && !elsewhere.current) fit(0);
    },
    [fit, overlays],
  );

  return { camera, showArea: hasBounds ? showArea : null, lookElsewhere, onLayout };
}
