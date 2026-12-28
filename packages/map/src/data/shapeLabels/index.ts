import { formatCallsign } from '@trace/domain';
import { isInsidePolygon, labelPoint, type LngLat } from '@trace/geo';
import type { Feature, FeatureCollection, Point } from 'geojson';
import type { MapDraftArea, MapProbability } from '../probability';
import type { MapScanRoute } from '../scanRoutes';

/**
 * A symbol on a polygon or a line is placed once in every map tile the shape crosses, so close up its label shows
 * several times. Each shape's label stands on a point of its own instead, as the polygons' names do.
 */
const labels = (points: { at: LngLat; label: string }[]): FeatureCollection<Point> => ({
  type: 'FeatureCollection',
  features: points.map(({ at, label }): Feature<Point> => ({
    type: 'Feature',
    geometry: { type: 'Point', coordinates: at },
    properties: { label },
  })),
});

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

/** Whether the ring is a hole: it starts inside another ring of the same line. */
const isHole = (ring: LngLat[], rings: LngLat[][]) =>
  rings.some(
    (other) => other !== ring && ring[0] && isInsidePolygon(ring[0], { type: 'Polygon', coordinates: [other] }),
  );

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

/** One callsign per route, halfway along the longest run of the part still ahead; a walked part has none (#606). */
export function scanRouteLabelFeatures(routes: readonly MapScanRoute[] = []): FeatureCollection<Point> {
  return labels(
    routes.flatMap((route) => {
      const longest = [...route.lines].sort((a, b) => b.length - a.length)[0] ?? [];
      const at = route.walked ? undefined : longest[Math.floor(longest.length / 2)];
      return at ? [{ at, label: formatCallsign(route.callsign) }] : [];
    }),
  );
}
