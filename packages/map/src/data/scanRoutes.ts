import type { LngLat } from '@trace/geo';
import type { Feature, FeatureCollection } from 'geojson';

/** One searcher's scan route in a polygon (#605): a proposal being reviewed, or the approved route. */
export interface MapScanRoute {
  participantId: string;
  callsign: number;
  /** The route in runs: it breaks where it jumps, such as over a bay of the polygon. */
  lines: LngLat[][];
  /** A proposal not approved yet, or a route no longer current: drawn dashed. */
  draft?: boolean;
  /** The part the searcher already walked (#606): drawn muted, with no label. */
  walked?: boolean;
}

/** The routes as lines; `scanRouteLabelFeatures` labels them. */
export function scanRouteFeatures(routes: readonly MapScanRoute[] = []): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: routes.map((route): Feature => ({
      type: 'Feature',
      geometry: { type: 'MultiLineString', coordinates: route.lines },
      properties: {
        participantId: route.participantId,
        draft: route.draft ?? false,
        walked: route.walked ?? false,
      },
    })),
  };
}
