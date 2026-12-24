import { boundsOf } from '@trace/geo';
import type { MissionPolygon } from '@trace/schemas';

/** How far from the middle, as a part of the frame's width or height, the searcher's dot still covers the name. */
const MIDDLE = 1 / 6;

/**
 * Which way the own polygon's name moves off what is drawn over its middle when the whole area shows: a rally point
 * inside the polygon's frame, whose name is the bigger and moves it far enough to clear the middle too, else the
 * searcher's own dot near the middle. Away from it; undefined when neither covers the name.
 */
export function labelShift(
  geometry: MissionPolygon['geometry'],
  rally: number[] | null,
  own: number[] | null,
): 'up' | 'down' | undefined {
  const [west, south, east, north] = boundsOf({
    type: 'FeatureCollection',
    features: [{ type: 'Feature', geometry, properties: {} }],
  });
  const middle: [number, number] = [(west + east) / 2, (south + north) / 2];
  const within = (point: number[] | null, reachLng: number, reachLat: number) =>
    !!point &&
    Math.abs((point[0] ?? NaN) - middle[0]) <= reachLng &&
    Math.abs((point[1] ?? NaN) - middle[1]) <= reachLat;
  const covering = within(rally, (east - west) / 2, (north - south) / 2)
    ? rally
    : within(own, (east - west) * MIDDLE, (north - south) * MIDDLE)
      ? own
      : null;
  if (!covering) return undefined;
  return (covering[1] ?? middle[1]) >= middle[1] ? 'down' : 'up';
}
