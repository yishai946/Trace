import { formatCallsign } from '@trace/domain';
import { distanceMeters, isInsidePolygon, labelPoint, type LngLat } from '@trace/geo';
import type { FeatureCollection, Point } from 'geojson';
import { collection, point } from '../geojson';
import type { MapDraftArea, MapProbability } from '../probability';
import type { MapScanRoute } from '../scanRoutes';

/**
 * A symbol on a polygon or a line is placed once in every map tile the shape crosses, so close up its label shows
 * several times. Each shape's label stands on a point of its own instead, as the polygons' names do.
 */
const labels = (points: { at: LngLat; label: string }[]): FeatureCollection<Point> =>
  collection(points.map(({ at, label }) => point(at, { label })));

/** The priority of each proposed area, in its middle. */
export function draftAreaLabelFeatures(areas: readonly MapDraftArea[] = []): FeatureCollection<Point> {
  return labels(
    areas.map((area) => ({
      at: labelPoint({ type: 'Polygon', coordinates: area.rings }),
      label: String(area.priority),
    })),
  );
}

const northernmost = (ring: LngLat[]): LngLat | undefined =>
  ring.reduce<LngLat | undefined>((top, at) => (top && top[1] >= at[1] ? top : at), undefined);

/** Whether the ring is a hole: it starts inside an odd number of the line's other rings. */
const isHole = (ring: LngLat[], rings: LngLat[][]) =>
  rings.filter(
    (other) => other !== ring && ring[0] && isInsidePolygon(ring[0], { type: 'Polygon', coordinates: [other] }),
  ).length %
    2 ===
  1;

/** One percentage per separate outline of each Containment line, at its top, where nested lines are apart. */
export function containmentLabelFeatures(probability: MapProbability | null | undefined): FeatureCollection<Point> {
  return labels(
    (probability?.containment ?? []).flatMap(({ level, rings }) =>
      rings.flatMap((ring) => {
        const at = isHole(ring, rings) ? undefined : northernmost(ring);
        return at ? [{ at, label: `${Math.round(level * 100)}%` }] : [];
      }),
    ),
  );
}

/** The legs of a run, each with its length in meters. */
const legs = (line: LngLat[]) =>
  line.slice(1).map((to, i) => {
    const from = line[i] ?? to;
    return { from, to, meters: distanceMeters(from, to) };
  });

const lengthOf = (line: LngLat[]) => legs(line).reduce((sum, leg) => sum + leg.meters, 0);

/** The point halfway along a run, by distance. */
function halfway(line: LngLat[]): LngLat | undefined {
  let left = lengthOf(line) / 2;
  for (const { from, to, meters } of legs(line)) {
    if (meters >= left && meters > 0) {
      const share = left / meters;
      return [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share];
    }
    left -= meters;
  }
  return line[0];
}

/** One callsign per route, halfway along the longest run of the part still ahead; a walked part has none (#606). */
export function scanRouteLabelFeatures(routes: readonly MapScanRoute[] = []): FeatureCollection<Point> {
  return labels(
    routes.flatMap((route) => {
      const longest = [...route.lines].sort((a, b) => lengthOf(b) - lengthOf(a))[0] ?? [];
      const at = route.walked ? undefined : halfway(longest);
      return at ? [{ at, label: formatCallsign(route.callsign) }] : [];
    }),
  );
}
